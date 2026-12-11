param(
    [int]$Port = 8080,
    [switch]$NoOpenBrowser
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Web.Extensions

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $RootDir 'data'
$DbPath = Join-Path $DataDir 'db.json'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$DbSyncLock = New-Object System.Object
$script:DbVersion = 1L

if (-not (Test-Path $DataDir)) {
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}

function Get-Sha256Hex {
    param([string]$Text)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
        $hash = $sha.ComputeHash($bytes)
        return ([System.BitConverter]::ToString($hash)).Replace('-', '').ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

function ConvertTo-JsonSafe {
    param($Object)
    return (ConvertTo-Json -InputObject $Object -Depth 12 -Compress)
}

function ConvertFrom-JsonSafe {
    param([string]$JsonText)
    $ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $ser.MaxJsonLength = 67108864
    return $ser.DeserializeObject($JsonText)
}

function Format-SemesterLabel {
    param(
        [string]$Term,
        [string]$AcademicYear,
        [string]$FallbackLabel = ''
    )
    $cleanTerm = if ($null -ne $Term) { $Term.Trim() } else { '' }
    $cleanYear = if ($null -ne $AcademicYear) { $AcademicYear.Trim() } else { '' }
    $cleanFallback = if ($null -ne $FallbackLabel) { $FallbackLabel.Trim() } else { '' }

    $termText = ''
    if ($cleanTerm -eq '1') {
        $termText = 'เทอม 1'
    } elseif ($cleanTerm -eq '2') {
        $termText = 'เทอม 2'
    } elseif ($cleanTerm) {
        $termText = $cleanTerm
    }

    if ($termText -and $cleanYear) { return "$termText ปีการศึกษา $cleanYear" }
    if ($termText) { return $termText }
    if ($cleanYear) { return "ปีการศึกษา $cleanYear" }
    return $cleanFallback
}

function Get-SemesterFromDate {
    param([string]$DateText = '')
    $y = 0
    $m = 0
    $cleanDate = if ($null -ne $DateText) { $DateText.Trim() } else { '' }
    if ($cleanDate -match '^(\d{4})-(\d{2})') {
        $y = [int]$Matches[1]
        $m = [int]$Matches[2]
    } else {
        $nowDt = [DateTime]::Now
        $y = $nowDt.Year
        $m = $nowDt.Month
    }
    $beYear = if ($y -lt 2400) { $y + 543 } else { $y }
    if ($m -ge 5 -and $m -le 10) {
        $term = '1'
        $acadYear = [string]$beYear
    } elseif ($m -ge 11) {
        $term = '2'
        $acadYear = [string]$beYear
    } else {
        $term = '2'
        $acadYear = [string]($beYear - 1)
    }
    return @{
        semesterTerm = $term
        academicYear = $acadYear
        label = (Format-SemesterLabel -Term $term -AcademicYear $acadYear)
    }
}

function New-SeedDatabase {
    $adminHash = Get-Sha256Hex '1223'
    $defSem = Get-SemesterFromDate ''

    $domains = New-Object System.Collections.ArrayList
    [void]$domains.Add('pkru.ac.th')

    $students = New-Object System.Collections.ArrayList
    $activities = New-Object System.Collections.ArrayList
    $records = New-Object System.Collections.ArrayList
    $profileRequests = New-Object System.Collections.ArrayList

    return @{
        settings = @{
            allowedDomains = $domains
            adminUsername = 'admin@pkru.ac.th'
            adminDisplayName = 'เจ้าหน้าที่งานบริการและสวัสดิการนักศึกษา'
            adminPasswordHash = $adminHash
            semesterTerm = $defSem['semesterTerm']
            academicYear = $defSem['academicYear']
            currentSemester = $defSem['label']
            lastHoursResetAt = ''
            termResetCount = 0
        }
        students = $students
        activities = $activities
        records = $records
        profileRequests = $profileRequests
    }
}

function Save-Database {
    param($Db)
    [System.Threading.Monitor]::Enter($DbSyncLock)
    $tmpPath = "$DbPath.tmp.$([System.Guid]::NewGuid().ToString('N'))"
    $bakPath = "$DbPath.bak"
    try {
        $json = ConvertTo-JsonSafe $Db
        [System.IO.File]::WriteAllText($tmpPath, $json, $Utf8NoBom)
        if (Test-Path $DbPath) {
            [System.IO.File]::Replace($tmpPath, $DbPath, $bakPath)
        } else {
            [System.IO.File]::Move($tmpPath, $DbPath)
        }
        $script:DbVersion = [long]($script:DbVersion + 1)
    } finally {
        if (Test-Path $tmpPath) {
            Remove-Item -LiteralPath $tmpPath -Force -ErrorAction SilentlyContinue
        }
        if (Test-Path $bakPath) {
            Remove-Item -LiteralPath $bakPath -Force -ErrorAction SilentlyContinue
        }
        [System.Threading.Monitor]::Exit($DbSyncLock)
    }
}

function Sync-ExpiredBans {
    param($Db)
    if ($null -eq $Db -or $null -eq $Db.students) { return $false }
    $dirty = $false
    $nowUtc = [DateTime]::UtcNow
    foreach ($s in $Db.students) {
        if ([bool]$s['isBanned'] -and $s['banUntil']) {
            $parsedUntil = [DateTime]::MinValue
            $ok = [DateTime]::TryParse(
                [string]$s['banUntil'],
                [System.Globalization.CultureInfo]::InvariantCulture,
                [System.Globalization.DateTimeStyles]::RoundtripKind,
                [ref]$parsedUntil
            )
            if ($ok -and $nowUtc -ge $parsedUntil.ToUniversalTime()) {
                $s['isBanned'] = $false
                $s['banReason'] = ''
                $s['bannedAt'] = ''
                $s['banDays'] = 0
                $s['banMinutes'] = 0
                $s['banUntil'] = ''
                $dirty = $true
            }
        }
    }
    return $dirty
}

function Sync-ActivityCapacityStatuses {
    param($Db)
    if ($null -eq $Db -or $null -eq $Db.activities) { return $false }
    $dirty = $false
    $records = if ($null -ne $Db.records) { $Db.records } else { @() }
    foreach ($a in $Db.activities) {
        if ($a['status'] -eq 'completed') { continue }
        $maxP = if ($null -ne $a['maxParticipants']) { [int]$a['maxParticipants'] } else { 0 }
        $activeCount = @($records | Where-Object { $_['activityId'] -eq $a['id'] -and $_['status'] -ne 'rejected' }).Count
        $isAutoClosed = [bool]$a['autoClosedFull']
        if ($a['status'] -eq 'open' -and $maxP -gt 0 -and $activeCount -ge $maxP) {
            $a['status'] = 'closed'
            $a['autoClosedFull'] = $true
            $dirty = $true
        } elseif ($a['status'] -eq 'closed' -and $isAutoClosed -and ($maxP -le 0 -or $activeCount -lt $maxP)) {
            $a['status'] = 'open'
            $a['autoClosedFull'] = $false
            $dirty = $true
        }
    }
    return $dirty
}

function Sync-StudentCollectedHours {
    param($Db)
    if ($null -eq $Db -or $null -eq $Db.students) { return $false }
    $dirty = $false
    $records = if ($null -ne $Db.records) { $Db.records } else { @() }
    foreach ($s in $Db.students) {
        $approvedSum = 0.0
        foreach ($r in $records) {
            if ($r['studentId'] -eq $s['id'] -and $r['status'] -eq 'approved' -and -not [bool]$r['termArchived']) {
                $approvedSum += [double]$r['hours']
            }
        }
        $approvedSum = [Math]::Round($approvedSum, 2)
        $currentHours = if ($null -ne $s['hours']) { [Math]::Round([double]$s['hours'], 2) } else { 0.0 }
        if ($null -eq $s['manualHoursOffset']) {
            if ($currentHours -gt 0 -and [Math]::Abs($currentHours - $approvedSum) -gt 0.001) {
                $s['manualHoursOffset'] = [Math]::Round(($currentHours - $approvedSum), 2)
            } else {
                $s['manualHoursOffset'] = 0.0
            }
            $dirty = $true
        }
        $offset = [double]$s['manualHoursOffset']
        $expected = [Math]::Max(0.0, [Math]::Round(($approvedSum + $offset), 2))
        if ($null -eq $s['hours'] -or [Math]::Abs($currentHours - $expected) -gt 0.001) {
            $s['hours'] = $expected
            $dirty = $true
        }
    }
    return $dirty
}

function Sync-SemesterMetadata {
    param($Db)
    if ($null -eq $Db -or $null -eq $Db.settings) { return $false }
    $dirty = $false
    $defSem = Get-SemesterFromDate ''

    $curTerm = if ($null -ne $Db.settings['semesterTerm']) { ([string]$Db.settings['semesterTerm']).Trim() } else { '' }
    $curYear = if ($null -ne $Db.settings['academicYear']) { ([string]$Db.settings['academicYear']).Trim() } else { '' }
    if ($curTerm -notin @('1', '2')) {
        $curTerm = $defSem['semesterTerm']
        $Db.settings['semesterTerm'] = $curTerm
        $dirty = $true
    }
    if ($curYear -notmatch '^\d{4}$') {
        $curYear = $defSem['academicYear']
        $Db.settings['academicYear'] = $curYear
        $dirty = $true
    }
    $expectedCurLabel = Format-SemesterLabel -Term $curTerm -AcademicYear $curYear
    if ([string]$Db.settings['currentSemester'] -ne $expectedCurLabel) {
        $Db.settings['currentSemester'] = $expectedCurLabel
        $dirty = $true
    }

    $actMap = @{}
    if ($null -ne $Db.activities) {
        foreach ($a in $Db.activities) {
            $aTerm = if ($null -ne $a['semesterTerm']) { ([string]$a['semesterTerm']).Trim() } else { '' }
            $aYear = if ($null -ne $a['academicYear']) { ([string]$a['academicYear']).Trim() } else { '' }
            if ($aTerm -notin @('1', '2') -or $aYear -notmatch '^\d{4}$') {
                $infA = Get-SemesterFromDate ([string]$a['date'])
                if ($aTerm -notin @('1', '2')) { $aTerm = $infA['semesterTerm']; $a['semesterTerm'] = $aTerm; $dirty = $true }
                if ($aYear -notmatch '^\d{4}$') { $aYear = $infA['academicYear']; $a['academicYear'] = $aYear; $dirty = $true }
            }
            $aLabel = Format-SemesterLabel -Term $aTerm -AcademicYear $aYear
            if (-not $a['termLabel'] -or $a['termLabel'] -ne $aLabel) {
                $a['termLabel'] = $aLabel
                $dirty = $true
            }
            $actMap[$a['id']] = $a
        }
    }

    if ($null -ne $Db.records) {
        foreach ($r in $Db.records) {
            $rTerm = if ($null -ne $r['semesterTerm']) { ([string]$r['semesterTerm']).Trim() } else { '' }
            $rYear = if ($null -ne $r['academicYear']) { ([string]$r['academicYear']).Trim() } else { '' }
            if (-not $r['termLabel'] -or $rTerm -notin @('1', '2') -or $rYear -notmatch '^\d{4}$') {
                $linkedAct = if ($r['activityId'] -and $actMap.ContainsKey($r['activityId'])) { $actMap[$r['activityId']] } else { $null }
                if ($rTerm -notin @('1', '2')) {
                    $rTerm = if ($null -ne $linkedAct -and $linkedAct['semesterTerm']) { [string]$linkedAct['semesterTerm'] } else { (Get-SemesterFromDate ([string]$r['date'])).semesterTerm }
                    $r['semesterTerm'] = $rTerm
                    $dirty = $true
                }
                if ($rYear -notmatch '^\d{4}$') {
                    $rYear = if ($null -ne $linkedAct -and $linkedAct['academicYear']) { [string]$linkedAct['academicYear'] } else { (Get-SemesterFromDate ([string]$r['date'])).academicYear }
                    $r['academicYear'] = $rYear
                    $dirty = $true
                }
                $rLabel = Format-SemesterLabel -Term $rTerm -AcademicYear $rYear
                if (-not $r['termLabel']) {
                    $r['termLabel'] = $rLabel
                    $dirty = $true
                }
            }
            if ([bool]$r['termArchived'] -and -not $r['archivedTermLabel']) {
                $r['archivedTermLabel'] = if ($r['termLabel']) { [string]$r['termLabel'] } else { (Format-SemesterLabel -Term $rTerm -AcademicYear $rYear) }
                $dirty = $true
            }
        }
    }

    return $dirty
}

function Sync-AdminSettingsDefaults {
    param($Db)
    if ($null -eq $Db) { return $false }
    $dirty = $false
    if ($null -eq $Db['settings']) {
        $Db['settings'] = (New-SeedDatabase)['settings']
        return $true
    }
    $raw = if ($null -ne $Db.settings['adminPasswordHash']) { ([string]$Db.settings['adminPasswordHash']).Trim().ToLowerInvariant() } else { '' }
    if (
        -not $raw -or
        $raw -eq '1223' -or
        $raw -eq 'bad37803e50c60fec774a7aeac4946e2594203f49d4c7237f3fa16b23ba48b79' -or
        $raw -notmatch '^[a-f0-9]{64}$'
    ) {
        $Db.settings['adminPasswordHash'] = (Get-Sha256Hex '1223')
        $dirty = $true
    } elseif ([string]$Db.settings['adminPasswordHash'] -ne $raw) {
        $Db.settings['adminPasswordHash'] = $raw
        $dirty = $true
    }
    return $dirty
}

function Read-Database {
    [System.Threading.Monitor]::Enter($DbSyncLock)
    try {
        if (-not (Test-Path $DbPath)) {
            $seed = New-SeedDatabase
            Save-Database $seed
            return $seed
        }
        $text = [System.IO.File]::ReadAllText($DbPath, $Utf8NoBom)
        $db = ConvertFrom-JsonSafe $text
        if ($null -eq $db) {
            $seed = New-SeedDatabase
            Save-Database $seed
            return $seed
        }
        $admDirty = Sync-AdminSettingsDefaults $db
        $semDirty = Sync-SemesterMetadata $db
        $banDirty = Sync-ExpiredBans $db
        $capDirty = Sync-ActivityCapacityStatuses $db
        $hrsDirty = Sync-StudentCollectedHours $db
        if ($admDirty -or $semDirty -or $banDirty -or $capDirty -or $hrsDirty) {
            Save-Database $db
        }
        return $db
    } finally {
        [System.Threading.Monitor]::Exit($DbSyncLock)
    }
}

function Get-PublicStudent {
    param($Student)
    $reason = if ($null -ne $Student['banReason']) { [string]$Student['banReason'] } else { '' }
    $bannedAt = if ($null -ne $Student['bannedAt']) { [string]$Student['bannedAt'] } else { '' }
    $banDays = if ($null -ne $Student['banDays']) { [int]$Student['banDays'] } else { 0 }
    $banMinutes = if ($null -ne $Student['banMinutes']) { [int]$Student['banMinutes'] } else { ($banDays * 1440) }
    $banUntil = if ($null -ne $Student['banUntil']) { [string]$Student['banUntil'] } else { '' }
    $phone = if ($null -ne $Student['phone']) { [string]$Student['phone'] } else { '' }
    return @{
        id = $Student['id']
        studentId = $Student['studentId']
        fullName = $Student['fullName']
        email = $Student['email']
        phone = $phone
        faculty = $Student['faculty']
        major = $Student['major']
        year = $Student['year']
        hours = if ($null -ne $Student['hours']) { [double]$Student['hours'] } else { 0 }
        avatar = $Student['avatar']
        isBanned = [bool]$Student['isBanned']
        banReason = $reason
        bannedAt = $bannedAt
        banDays = $banDays
        banMinutes = $banMinutes
        banUntil = $banUntil
        createdAt = $Student['createdAt']
    }
}

function Format-DurationThaiFromMinutes {
    param([int]$TotalMinutes)
    if ($TotalMinutes -le 0) { return 'ถาวร' }
    $d = [int][Math]::Floor($TotalMinutes / 1440)
    $rem = $TotalMinutes % 1440
    $h = [int][Math]::Floor($rem / 60)
    $m = $rem % 60
    $parts = New-Object System.Collections.ArrayList
    if ($d -gt 0) { [void]$parts.Add("$d วัน") }
    if ($h -gt 0) { [void]$parts.Add("$h ชั่วโมง") }
    if ($m -gt 0) { [void]$parts.Add("$m นาที") }
    return ($parts -join ' ')
}

function Format-ThaiDateTimeFromIso {
    param([string]$IsoStr)
    if ([string]::IsNullOrWhiteSpace($IsoStr)) { return '' }
    $dt = [DateTime]::MinValue
    $ok = [DateTime]::TryParse(
        $IsoStr,
        [System.Globalization.CultureInfo]::InvariantCulture,
        [System.Globalization.DateTimeStyles]::RoundtripKind,
        [ref]$dt
    )
    if (-not $ok) { return $IsoStr }
    $local = $dt.ToLocalTime()
    $months = @('ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.')
    $beYear = if ($local.Year -lt 2400) { $local.Year + 543 } else { $local.Year }
    return "$($local.Day) $($months[$local.Month - 1]) $beYear เวลา $($local.ToString('HH:mm')) น."
}

function Get-StudentBanMessage {
    param($Student)
    $reason = if ($Student -and $Student['banReason']) { ([string]$Student['banReason']).Trim() } else { '' }
    $banDays = if ($Student -and $null -ne $Student['banDays']) { [int]$Student['banDays'] } else { 0 }
    $banMinutes = if ($Student -and $null -ne $Student['banMinutes']) { [int]$Student['banMinutes'] } else { ($banDays * 1440) }
    $banUntil = if ($Student -and $Student['banUntil']) { ([string]$Student['banUntil']).Trim() } else { '' }

    $durationText = if ($banUntil) {
        $untilText = Format-ThaiDateTimeFromIso $banUntil
        if ($banMinutes -gt 0) {
            $durLabel = Format-DurationThaiFromMinutes $banMinutes
            "แบน $durLabel (ปลดแบนอัตโนมัติ $untilText)"
        } else {
            "ปลดแบนอัตโนมัติ $untilText"
        }
    } else {
        'แบนถาวร'
    }

    if ($reason) {
        return "ไม่สามารถสมัครกิจกรรมได้: บัญชีของท่านถูกแบน ($durationText) เหตุผล: $reason — กรุณาติดต่องานบริการและสวัสดิการนักศึกษา"
    }
    return "ไม่สามารถสมัครกิจกรรมได้: บัญชีของท่านถูกแบน ($durationText) — กรุณาติดต่องานบริการและสวัสดิการนักศึกษา"
}

function Get-PublicDbView {
    param($Db)
    $publicStudents = New-Object System.Collections.ArrayList
    foreach ($s in $Db.students) {
        [void]$publicStudents.Add((Get-PublicStudent $s))
    }

    $pubDomains = New-Object System.Collections.ArrayList
    foreach ($d in $Db.settings['allowedDomains']) { [void]$pubDomains.Add($d) }

    $pubActivities = New-Object System.Collections.ArrayList
    foreach ($a in $Db.activities) { [void]$pubActivities.Add($a) }

    $pubRecords = New-Object System.Collections.ArrayList
    foreach ($r in $Db.records) { [void]$pubRecords.Add($r) }

    $pubProfileRequests = New-Object System.Collections.ArrayList
    if ($null -ne $Db['profileRequests']) {
        foreach ($pq in $Db['profileRequests']) { [void]$pubProfileRequests.Add($pq) }
    }

    $publicSettings = @{
        allowedDomains = $pubDomains
        adminUsername = $Db.settings['adminUsername']
        adminDisplayName = $Db.settings['adminDisplayName']
        semesterTerm = if ($null -ne $Db.settings['semesterTerm']) { [string]$Db.settings['semesterTerm'] } else { '' }
        academicYear = if ($null -ne $Db.settings['academicYear']) { [string]$Db.settings['academicYear'] } else { '' }
        currentSemester = if ($null -ne $Db.settings['currentSemester']) { [string]$Db.settings['currentSemester'] } else { '' }
        lastHoursResetAt = if ($null -ne $Db.settings['lastHoursResetAt']) { [string]$Db.settings['lastHoursResetAt'] } else { '' }
        termResetCount = if ($null -ne $Db.settings['termResetCount']) { [int]$Db.settings['termResetCount'] } else { 0 }
    }

    return @{
        dbVersion = $script:DbVersion
        settings = $publicSettings
        students = $publicStudents
        activities = $pubActivities
        records = $pubRecords
        profileRequests = $pubProfileRequests
    }
}

function Test-UniversityEmail {
    param([string]$Email, $AllowedDomains)
    $clean = ([string]$Email).Trim().ToLowerInvariant()
    if ($clean -notmatch '^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$') {
        return $false
    }
    $domain = $Matches[1]
    foreach ($d in $AllowedDomains) {
        $dom = ([string]$d).Trim().ToLowerInvariant()
        if ($dom -and ($domain -eq $dom -or $domain.EndsWith('.' + $dom))) {
            return $true
        }
    }
    return $false
}

function Test-ValidProfileImage {
    param([string]$DataUrl)
    if ([string]::IsNullOrWhiteSpace($DataUrl)) { return $false }
    return ($DataUrl -match '^data:image/(jpeg|jpg|png|webp|gif|svg\+xml);base64,' -or $DataUrl -match '^data:image/svg\+xml;charset=utf-8,')
}

function Normalize-PhoneNumber {
    param([string]$Phone)
    $clean = ([string]$Phone -replace '[\s\-\(\)\.]+', '').Trim()
    if ($clean -match '^\+66(\d{8,9})$') {
        $clean = '0' + $Matches[1]
    }
    return $clean
}

function Test-ValidPhoneNumber {
    param([string]$Phone)
    $clean = Normalize-PhoneNumber $Phone
    return ($clean -match '^0\d{8,9}$')
}

function New-ItemId {
    param([string]$Prefix)
    $stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $rand = ([Guid]::NewGuid().ToString('N')).Substring(0, 6)
    return "${Prefix}_${stamp}_${rand}"
}

function Write-HttpResponse {
    param(
        [System.IO.Stream]$Stream,
        [int]$StatusCode,
        [string]$StatusText,
        [string]$ContentType,
        [byte[]]$BodyBytes,
        [bool]$NoStore = $false
    )
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append("HTTP/1.1 $StatusCode $StatusText`r`n")
    [void]$sb.Append("Content-Type: $ContentType`r`n")
    [void]$sb.Append("Content-Length: $($BodyBytes.Length)`r`n")
    if ($NoStore) {
        [void]$sb.Append("Cache-Control: no-store`r`n")
    }
    [void]$sb.Append("Connection: close`r`n`r`n")
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($sb.ToString())
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($BodyBytes.Length -gt 0) {
        $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
    }
    $Stream.Flush()
}

function Send-JsonResponse {
    param($Stream, [int]$StatusCode, $Payload)
    $statusMap = @{ 200 = 'OK'; 400 = 'Bad Request'; 401 = 'Unauthorized'; 403 = 'Forbidden'; 404 = 'Not Found'; 500 = 'Internal Server Error' }
    $statusText = if ($statusMap.ContainsKey($StatusCode)) { $statusMap[$StatusCode] } else { 'OK' }
    $json = ConvertTo-JsonSafe $Payload
    $bytes = $Utf8NoBom.GetBytes($json)
    Write-HttpResponse -Stream $Stream -StatusCode $StatusCode -StatusText $statusText -ContentType 'application/json; charset=utf-8' -BodyBytes $bytes -NoStore $true
}

function Send-StaticFile {
    param($Stream, [string]$RelativePath)
    if ([string]::IsNullOrWhiteSpace($RelativePath) -or $RelativePath -eq '/') {
        $RelativePath = 'index.html'
    }
    $cleanRel = $RelativePath.TrimStart('/').Replace('/', '\')
    $fullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $cleanRel))
    $rootFull = [System.IO.Path]::GetFullPath($RootDir)

    if (-not $fullPath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        $bytes = $Utf8NoBom.GetBytes('403 Forbidden')
        Write-HttpResponse -Stream $Stream -StatusCode 403 -StatusText 'Forbidden' -ContentType 'text/plain; charset=utf-8' -BodyBytes $bytes
        return
    }
    if (-not (Test-Path $fullPath -PathType Leaf)) {
        $bytes = $Utf8NoBom.GetBytes('404 Not Found')
        Write-HttpResponse -Stream $Stream -StatusCode 404 -StatusText 'Not Found' -ContentType 'text/plain; charset=utf-8' -BodyBytes $bytes
        return
    }

    $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
    $mimeMap = @{
        '.html' = 'text/html; charset=utf-8'
        '.css'  = 'text/css; charset=utf-8'
        '.js'   = 'application/javascript; charset=utf-8'
        '.json' = 'application/json; charset=utf-8'
        '.sql'  = 'text/plain; charset=utf-8'
        '.jpg'  = 'image/jpeg'
        '.jpeg' = 'image/jpeg'
        '.png'  = 'image/png'
        '.webp' = 'image/webp'
        '.svg'  = 'image/svg+xml'
    }
    $contentType = if ($mimeMap.ContainsKey($ext)) { $mimeMap[$ext] } else { 'application/octet-stream' }
    $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
    $noStore = $ext -in @('.html', '.css', '.js', '.json')
    Write-HttpResponse -Stream $Stream -StatusCode 200 -StatusText 'OK' -ContentType $contentType -BodyBytes $fileBytes -NoStore $noStore
}

function Read-HttpRequest {
    param([System.IO.Stream]$Stream)
    $ms = New-Object System.IO.MemoryStream
    $buf = New-Object byte[] 8192
    $headerEnd = -1

    while ($true) {
        $read = $Stream.Read($buf, 0, $buf.Length)
        if ($read -le 0) { break }
        $ms.Write($buf, 0, $read)
        $arr = $ms.ToArray()
        $textSoFar = [System.Text.Encoding]::ASCII.GetString($arr)
        $idx = $textSoFar.IndexOf("`r`n`r`n")
        if ($idx -ge 0) {
            $headerEnd = $idx + 4
            break
        }
        if ($ms.Length -gt 65536) { break }
    }

    if ($headerEnd -lt 0) { return $null }

    $allBytes = $ms.ToArray()
    $headerText = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEnd)
    $lines = $headerText -split "`r`n"
    $requestParts = ($lines[0]).Split(' ')
    if ($requestParts.Length -lt 2) { return $null }

    $method = $requestParts[0].ToUpperInvariant()
    $rawTarget = $requestParts[1]
    $path = ($rawTarget.Split('?')[0])

    $contentLength = 0
    for ($i = 1; $i -lt $lines.Length; $i++) {
        if ($lines[$i] -match '^Content-Length\s*:\s*(\d+)') {
            $contentLength = [int]$Matches[1]
        }
    }

    $bodyText = ''
    if ($contentLength -gt 0) {
        $bodyMs = New-Object System.IO.MemoryStream
        $already = $allBytes.Length - $headerEnd
        if ($already -gt 0) {
            $take = [Math]::Min($already, $contentLength)
            $bodyMs.Write($allBytes, $headerEnd, $take)
        }
        while ($bodyMs.Length -lt $contentLength) {
            $need = [int][Math]::Min($buf.Length, $contentLength - $bodyMs.Length)
            $r = $Stream.Read($buf, 0, $need)
            if ($r -le 0) { break }
            $bodyMs.Write($buf, 0, $r)
        }
        $bodyText = $Utf8NoBom.GetString($bodyMs.ToArray())
        $bodyMs.Dispose()
    }
    $ms.Dispose()

    return @{
        Method = $method
        Path = $path
        BodyText = $bodyText
    }
}

function Invoke-ApiRequest {
    param($Stream, [string]$Method, [string]$Path, [string]$BodyText)
    [System.Threading.Monitor]::Enter($DbSyncLock)
    try {
        if ($Method -eq 'GET' -and $Path -eq '/api/health') {
            Send-JsonResponse $Stream 200 @{ ok = $true; mode = 'server' }
            return
        }

        if ($Method -eq 'GET' -and $Path -eq '/api/data') {
            $db = Read-Database
            Send-JsonResponse $Stream 200 (Get-PublicDbView $db)
            return
        }

        $body = if ($BodyText) { ConvertFrom-JsonSafe $BodyText } else { @{} }
        $db = Read-Database

        if ($Method -eq 'POST' -and $Path -eq '/api/register') {
            $avatar = [string]$body['avatar']
            $email = ([string]$body['email']).Trim().ToLowerInvariant()
            $studentId = ([string]$body['studentId']).Trim()
            $fullName = ([string]$body['fullName']).Trim()
            $phone = Normalize-PhoneNumber ([string]$body['phone'])
            $faculty = ([string]$body['faculty']).Trim()
            $major = ([string]$body['major']).Trim()
            $year = ([string]$body['year']).Trim()
            $passwordHash = ([string]$body['passwordHash']).Trim()

            if (-not (Test-ValidProfileImage $avatar)) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาอัปโหลดรูปโปรไฟล์ก่อนลงทะเบียน (บังคับตั้งรูปโปรไฟล์)' }
                return
            }
            if (-not (Test-UniversityEmail -Email $email -AllowedDomains $db.settings['allowedDomains'])) {
                $domText = ($db.settings['allowedDomains'] | ForEach-Object { '@' + $_ }) -join ', '
                Send-JsonResponse $Stream 400 @{ ok = $false; error = "บังคับใช้อีเมลมหาวิทยาลัยเท่านั้น ($domText)" }
                return
            }
            if ($studentId.Length -lt 5 -or -not $fullName -or -not $faculty -or -not $major) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกรหัสนักศึกษา ชื่อ-นามสกุล คณะ และสาขาวิชาให้ครบถ้วน' }
                return
            }
            if (-not (Test-ValidPhoneNumber $phone)) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง (ตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678)' }
                return
            }
            if ($db.students | Where-Object { ([string]$_['email']).ToLowerInvariant() -eq $email }) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'อีเมลมหาวิทยาลัยนี้ถูกลงทะเบียนในระบบแล้ว' }
                return
            }
            if ($db.students | Where-Object { $_['studentId'] -eq $studentId }) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'รหัสนักศึกษานี้ถูกลงทะเบียนในระบบแล้ว' }
                return
            }

            $newStu = @{
                id = (New-ItemId 'stu')
                studentId = $studentId
                fullName = $fullName
                email = $email
                phone = $phone
                faculty = $faculty
                major = $major
                year = if ($year) { $year } else { '1' }
                hours = 0
                manualHoursOffset = 0
                avatar = $avatar
                isBanned = $false
                banReason = ''
                bannedAt = ''
                banDays = 0
                banMinutes = 0
                banUntil = ''
                passwordHash = $passwordHash
                createdAt = [DateTime]::UtcNow.ToString('o')
            }
            $stuList = New-Object System.Collections.ArrayList
            foreach ($item in $db.students) { [void]$stuList.Add($item) }
            [void]$stuList.Add($newStu)
            $db['students'] = $stuList
            Save-Database $db

            Send-JsonResponse $Stream 200 @{ ok = $true; student = (Get-PublicStudent $newStu); db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/login') {
            $ident = ([string]$body['identifier']).Trim().ToLowerInvariant()
            $pwHash = ([string]$body['passwordHash']).Trim()
            $found = $db.students | Where-Object {
                (([string]$_['email']).ToLowerInvariant() -eq $ident -or ([string]$_['studentId']).ToLowerInvariant() -eq $ident) -and
                $_['passwordHash'] -eq $pwHash
            } | Select-Object -First 1

            if ($null -eq $found) {
                Send-JsonResponse $Stream 401 @{ ok = $false; error = 'อีเมล/รหัสนักศึกษา หรือรหัสผ่านไม่ถูกต้อง' }
                return
            }
            Send-JsonResponse $Stream 200 @{ ok = $true; student = (Get-PublicStudent $found); db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/student/reset-password') {
            $email = ([string]$body['email']).Trim().ToLowerInvariant()
            $studentId = ([string]$body['studentId']).Trim()
            $phone = Normalize-PhoneNumber ([string]$body['phone'])
            $newPwHash = ([string]$body['newPasswordHash']).Trim().ToLowerInvariant()

            if (-not (Test-UniversityEmail -Email $email -AllowedDomains $db.settings['allowedDomains'])) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกอีเมลมหาวิทยาลัยให้ถูกต้อง' }
                return
            }
            if ($studentId.Length -lt 5 -or -not (Test-ValidPhoneNumber $phone)) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกรหัสนักศึกษาและเบอร์โทรศัพท์ให้ถูกต้อง' }
                return
            }
            if ($newPwHash -notmatch '^[a-f0-9]{64}$') {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'รหัสผ่านใหม่ไม่ถูกต้อง' }
                return
            }

            $target = $db.students | Where-Object {
                ([string]$_['email']).ToLowerInvariant() -eq $email -and
                [string]$_['studentId'] -eq $studentId -and
                -not [string]::IsNullOrWhiteSpace([string]$_['phone']) -and
                (Normalize-PhoneNumber ([string]$_['phone'])) -eq $phone
            } | Select-Object -First 1

            if ($null -eq $target) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบข้อมูลนักศึกษาที่อีเมล รหัสนักศึกษา และเบอร์โทรศัพท์ตรงกัน' }
                return
            }

            $target['passwordHash'] = $newPwHash
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true }
            return
        }

        if ($Method -eq 'PUT' -and $Path -eq '/api/student/profile') {
            $id = [string]$body['id']
            $avatar = [string]$body['avatar']
            $phone = Normalize-PhoneNumber ([string]$body['phone'])
            if (-not (Test-ValidProfileImage $avatar)) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'ต้องมีรูปโปรไฟล์เสมอ ไม่สามารถลบรูปโปรไฟล์ออกได้' }
                return
            }
            if (-not (Test-ValidPhoneNumber $phone)) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง (ตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678)' }
                return
            }
            $target = $db.students | Where-Object { $_['id'] -eq $id } | Select-Object -First 1
            if ($null -eq $target) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบข้อมูลนักศึกษา' }
                return
            }
            $target['fullName'] = ([string]$body['fullName']).Trim()
            $target['phone'] = $phone
            $target['faculty'] = ([string]$body['faculty']).Trim()
            $target['major'] = ([string]$body['major']).Trim()
            $target['year'] = ([string]$body['year']).Trim()
            $target['avatar'] = $avatar
            Save-Database $db

            Send-JsonResponse $Stream 200 @{ ok = $true; student = (Get-PublicStudent $target); db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/student/profile-request') {
            $stuId = ([string]$body['studentId']).Trim()
            $reason = ([string]$body['reason']).Trim()
            if ([string]::IsNullOrWhiteSpace($reason)) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุเหตุผลในการขอแก้ไขข้อมูล (บังคับกรอก)' }
                return
            }
            $stu = $db.students | Where-Object { $_['id'] -eq $stuId } | Select-Object -First 1
            if ($null -eq $stu) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบข้อมูลนักศึกษา' }
                return
            }
            $reqEmail = ([string]$body['requestedEmail']).Trim().ToLowerInvariant()
            if ([string]::IsNullOrWhiteSpace($reqEmail)) { $reqEmail = ([string]$stu['email']).ToLowerInvariant() }
            $reqStuId = ([string]$body['requestedStudentId']).Trim()
            if ([string]::IsNullOrWhiteSpace($reqStuId)) { $reqStuId = [string]$stu['studentId'] }

            if (-not (Test-UniversityEmail -Email $reqEmail -AllowedDomains $db.settings['allowedDomains'])) {
                $domText = ($db.settings['allowedDomains'] | ForEach-Object { '@' + $_ }) -join ', '
                Send-JsonResponse $Stream 400 @{ ok = $false; error = "บังคับใช้อีเมลมหาวิทยาลัยเท่านั้น ($domText)" }
                return
            }
            if ($reqStuId.Length -lt 5) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกรหัสนักศึกษาให้ถูกต้อง (อย่างน้อย 5 ตัวอักษร)' }
                return
            }
            if ($reqEmail -eq ([string]$stu['email']).ToLowerInvariant() -and $reqStuId -eq [string]$stu['studentId']) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุอีเมลมหาวิทยาลัยหรือรหัสนักศึกษาใหม่ที่แตกต่างจากเดิมอย่างน้อย 1 รายการ' }
                return
            }
            if ($null -eq $db['profileRequests']) { $db['profileRequests'] = New-Object System.Collections.ArrayList }
            if ($db['profileRequests'] | Where-Object { $_['studentId'] -eq $stuId -and $_['status'] -eq 'pending' }) {
                Send-JsonResponse $Stream 409 @{ ok = $false; error = 'คุณมีคำขอแก้ไขข้อมูลที่รอแอดมินพิจารณาอยู่แล้ว' }
                return
            }
            if ($reqEmail -ne ([string]$stu['email']).ToLowerInvariant() -and ($db.students | Where-Object { $_['id'] -ne $stuId -and ([string]$_['email']).ToLowerInvariant() -eq $reqEmail })) {
                Send-JsonResponse $Stream 409 @{ ok = $false; error = 'อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว' }
                return
            }
            if ($reqStuId -ne [string]$stu['studentId'] -and ($db.students | Where-Object { $_['id'] -ne $stuId -and $_['studentId'] -eq $reqStuId })) {
                Send-JsonResponse $Stream 409 @{ ok = $false; error = 'รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว' }
                return
            }

            $newReq = @{
                id = (New-ItemId 'preq')
                studentId = $stuId
                currentEmail = $stu['email']
                currentStudentId = $stu['studentId']
                requestedEmail = $reqEmail
                requestedStudentId = $reqStuId
                reason = $reason
                status = 'pending'
                adminNote = ''
                reviewedAt = ''
                createdAt = [DateTime]::UtcNow.ToString('o')
            }
            $reqList = New-Object System.Collections.ArrayList
            [void]$reqList.Add($newReq)
            foreach ($item in $db['profileRequests']) { [void]$reqList.Add($item) }
            $db['profileRequests'] = $reqList
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; request = $newReq; db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/student/profile-request/cancel') {
            $stuId = ([string]$body['studentId']).Trim()
            $reqId = ([string]$body['requestId']).Trim()
            if ($null -ne $db['profileRequests']) {
                $kept = New-Object System.Collections.ArrayList
                foreach ($item in $db['profileRequests']) {
                    if (-not ($item['id'] -eq $reqId -and $item['studentId'] -eq $stuId -and $item['status'] -eq 'pending')) {
                        [void]$kept.Add($item)
                    }
                }
                $db['profileRequests'] = $kept
                Save-Database $db
            }
            Send-JsonResponse $Stream 200 @{ ok = $true; db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/admin/profile-requests/review') {
            $reqId = ([string]$body['requestId']).Trim()
            $decision = ([string]$body['decision']).Trim().ToLowerInvariant()
            $adminNote = ([string]$body['adminNote']).Trim()
            if ($decision -notin @('approved', 'rejected')) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'ผลการพิจารณาไม่ถูกต้อง' }
                return
            }
            if ($null -eq $db['profileRequests']) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบคำขอแก้ไขข้อมูลนี้' }
                return
            }
            $pq = $db['profileRequests'] | Where-Object { $_['id'] -eq $reqId } | Select-Object -First 1
            if ($null -eq $pq) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบคำขอแก้ไขข้อมูลนี้' }
                return
            }
            if ($pq['status'] -ne 'pending') {
                Send-JsonResponse $Stream 409 @{ ok = $false; error = 'คำขอนี้ถูกพิจารณาไปแล้ว' }
                return
            }
            if ($decision -eq 'approved') {
                $stu = $db.students | Where-Object { $_['id'] -eq $pq['studentId'] } | Select-Object -First 1
                if ($null -eq $stu) {
                    Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบข้อมูลนักศึกษาเจ้าของคำขอ' }
                    return
                }
                $newEmail = if ($pq['requestedEmail']) { ([string]$pq['requestedEmail']).ToLowerInvariant() } else { ([string]$stu['email']).ToLowerInvariant() }
                $newStuId = if ($pq['requestedStudentId']) { [string]$pq['requestedStudentId'] } else { [string]$stu['studentId'] }
                if ($db.students | Where-Object { $_['id'] -ne $stu['id'] -and ([string]$_['email']).ToLowerInvariant() -eq $newEmail }) {
                    Send-JsonResponse $Stream 409 @{ ok = $false; error = 'อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว' }
                    return
                }
                if ($db.students | Where-Object { $_['id'] -ne $stu['id'] -and $_['studentId'] -eq $newStuId }) {
                    Send-JsonResponse $Stream 409 @{ ok = $false; error = 'รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว' }
                    return
                }
                $stu['email'] = $newEmail
                $stu['studentId'] = $newStuId
                foreach ($r in $db.records) {
                    if ($r['studentId'] -eq $stu['id']) {
                        $r['applicantEmail'] = $newEmail
                        $r['applicantStudentId'] = $newStuId
                    }
                }
            }
            $pq['status'] = $decision
            $pq['adminNote'] = $adminNote
            $pq['reviewedAt'] = [DateTime]::UtcNow.ToString('o')
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; request = $pq; db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/student/join') {
            $stuId = [string]$body['studentId']
            $actId = [string]$body['activityId']
            $stu = $db.students | Where-Object { $_['id'] -eq $stuId } | Select-Object -First 1
            if ($null -eq $stu) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบข้อมูลนักศึกษา' }
                return
            }
            if ([bool]$stu['isBanned']) {
                Send-JsonResponse $Stream 403 @{ ok = $false; banned = $true; banReason = ([string]$stu['banReason']); error = (Get-StudentBanMessage $stu) }
                return
            }
            $act = $db.activities | Where-Object { $_['id'] -eq $actId } | Select-Object -First 1
            if ($null -eq $act) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบกิจกรรมที่เลือก' }
                return
            }
            if ($act['status'] -ne 'open') {
                if ([bool]$act['autoClosedFull']) {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กิจกรรมนี้มีผู้สมัครครบจำนวนและปิดรับสมัครแล้ว' }
                } else {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กิจกรรมนี้ปิดรับสมัครแล้ว' }
                }
                return
            }
            $dup = $db.records | Where-Object { $_['studentId'] -eq $stuId -and $_['activityId'] -eq $actId -and $_['status'] -ne 'rejected' }
            if ($dup) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'คุณได้ลงทะเบียนเข้าร่วมกิจกรรมนี้แล้ว' }
                return
            }
            $joinedCount = @($db.records | Where-Object { $_['activityId'] -eq $actId -and $_['status'] -ne 'rejected' }).Count
            $maxP = [int]$act['maxParticipants']
            if ($maxP -gt 0 -and $joinedCount -ge $maxP) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กิจกรรมนี้มีผู้สมัครเต็มจำนวนแล้ว' }
                return
            }

            $appStuId = ([string]$body['applicantStudentId']).Trim()
            if (-not $appStuId) { $appStuId = [string]$stu['studentId'] }
            $appName = ([string]$body['applicantName']).Trim()
            if (-not $appName) { $appName = [string]$stu['fullName'] }
            $appEmail = ([string]$body['applicantEmail']).Trim().ToLowerInvariant()
            if (-not $appEmail) { $appEmail = [string]$stu['email'] }
            $appFaculty = ([string]$body['applicantFaculty']).Trim()
            if (-not $appFaculty) { $appFaculty = [string]$stu['faculty'] }
            $appMajor = ([string]$body['applicantMajor']).Trim()
            if (-not $appMajor) { $appMajor = [string]$stu['major'] }
            $appYear = ([string]$body['applicantYear']).Trim()
            if (-not $appYear) { $appYear = [string]$stu['year'] }
            $appNote = ([string]$body['applicantNote']).Trim()
            $rawPhone = if ($null -ne $body['applicantPhone'] -and [string]$body['applicantPhone'] -ne '') { [string]$body['applicantPhone'] } else { [string]$body['phone'] }
            $appPhone = Normalize-PhoneNumber $rawPhone

            if (-not $appStuId -or -not $appName -or -not $appFaculty -or -not $appMajor) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกข้อมูลนักศึกษา (รหัสนักศึกษา ชื่อ-นามสกุล คณะ และสาขาวิชา) ให้ครบถ้วนก่อนสมัครกิจกรรม' }
                return
            }
            if (-not (Test-ValidPhoneNumber $appPhone)) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้องก่อนสมัครกิจกรรม (ตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678)' }
                return
            }
            $stu['phone'] = $appPhone

            $newRec = @{
                id = (New-ItemId 'rec')
                studentId = $stuId
                activityId = $act['id']
                title = $act['title']
                category = $act['category']
                date = $act['date']
                hours = [double]$act['hours']
                status = 'pending'
                note = 'สมัครเข้าร่วมกิจกรรมแล้ว รอแอดมินอนุมัติ'
                applicantStudentId = $appStuId
                applicantName = $appName
                applicantPhone = $appPhone
                applicantEmail = $appEmail
                applicantFaculty = $appFaculty
                applicantMajor = $appMajor
                applicantYear = $appYear
                applicantNote = $appNote
                semesterTerm = if ($null -ne $act['semesterTerm'] -and [string]$act['semesterTerm']) { [string]$act['semesterTerm'] } else { [string]$db.settings['semesterTerm'] }
                academicYear = if ($null -ne $act['academicYear'] -and [string]$act['academicYear']) { [string]$act['academicYear'] } else { [string]$db.settings['academicYear'] }
                termLabel = if ($null -ne $act['termLabel'] -and [string]$act['termLabel']) { [string]$act['termLabel'] } else { [string]$db.settings['currentSemester'] }
                updatedBy = 'student'
                createdAt = [DateTime]::UtcNow.ToString('o')
            }
            $recList = New-Object System.Collections.ArrayList
            foreach ($item in $db.records) { [void]$recList.Add($item) }
            [void]$recList.Add($newRec)
            $db['records'] = $recList
            [void](Sync-ActivityCapacityStatuses $db)
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; record = $newRec; db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/student/cancel') {
            $stuId = [string]$body['studentId']
            $recId = [string]$body['recordId']
            $target = $db.records | Where-Object { $_['id'] -eq $recId -and $_['studentId'] -eq $stuId } | Select-Object -First 1
            if ($null -eq $target) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบรายการลงทะเบียน' }
                return
            }
            if ($target['status'] -notin @('pending', 'registered')) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'ไม่สามารถยกเลิกกิจกรรมที่ทำกิจกรรมสำเร็จแล้วได้' }
                return
            }
            $actTarget = if ($target['activityId']) { $db.activities | Where-Object { $_['id'] -eq $target['activityId'] } | Select-Object -First 1 } else { $null }
            $actDateRaw = if ($actTarget -and $actTarget['date']) { [string]$actTarget['date'] } else { [string]$target['date'] }
            $actDateStr = if ($actDateRaw.Length -ge 10) { $actDateRaw.Substring(0, 10) } else { $actDateRaw }
            $todayTh = [DateTime]::UtcNow.AddHours(7).ToString('yyyy-MM-dd')
            if ($actDateStr -match '^\d{4}-\d{2}-\d{2}$' -and $todayTh -ge $actDateStr) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'ถึงวันจัดกิจกรรมแล้ว ไม่สามารถยกเลิกได้ (ยกเลิกได้เฉพาะก่อนถึงวันกิจกรรม)' }
                return
            }
            $recList = New-Object System.Collections.ArrayList
            foreach ($item in $db.records) {
                if ($item['id'] -ne $recId) { [void]$recList.Add($item) }
            }
            $db['records'] = $recList
            [void](Sync-ActivityCapacityStatuses $db)
            [void](Sync-StudentCollectedHours $db)
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/admin/login') {
            $pwHash = ([string]$body['passwordHash']).Trim()
            if (-not $pwHash -or $pwHash -ne $db.settings['adminPasswordHash']) {
                Send-JsonResponse $Stream 401 @{ ok = $false; error = 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' }
                return
            }
            Send-JsonResponse $Stream 200 @{
                ok = $true
                admin = @{
                    username = $db.settings['adminUsername']
                    displayName = $db.settings['adminDisplayName']
                }
                db = (Get-PublicDbView $db)
            }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/admin/activities') {
            $actTitle = ([string]$body['title']).Trim()
            $actLocation = ([string]$body['location']).Trim()
            if (-not $actTitle) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุชื่อกิจกรรม' }
                return
            }
            if (-not $actLocation) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุสถานที่จัดกิจกรรม' }
                return
            }
            $actSemTerm = if ($null -ne $body['semesterTerm'] -and ([string]$body['semesterTerm']).Trim()) { ([string]$body['semesterTerm']).Trim() } else { [string]$db.settings['semesterTerm'] }
            $actAcadYear = if ($null -ne $body['academicYear'] -and ([string]$body['academicYear']).Trim()) { ([string]$body['academicYear']).Trim() } else { [string]$db.settings['academicYear'] }
            if ($actSemTerm -notin @('1', '2')) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาเลือกภาคเรียน (เทอม 1 หรือ เทอม 2)' }
                return
            }
            if ($actAcadYear -notmatch '^\d{4}$') {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)' }
                return
            }
            $actTermLabel = Format-SemesterLabel -Term $actSemTerm -AcademicYear $actAcadYear
            $act = @{
                id = (New-ItemId 'act')
                title = $actTitle
                category = ([string]$body['category']).Trim()
                date = [string]$body['date']
                time = ([string]$body['time']).Trim()
                location = $actLocation
                hours = [double]$body['hours']
                maxParticipants = [int]$body['maxParticipants']
                status = [string]$body['status']
                semesterTerm = $actSemTerm
                academicYear = $actAcadYear
                termLabel = $actTermLabel
                autoClosedFull = $false
                description = ([string]$body['description']).Trim()
                createdAt = [DateTime]::UtcNow.ToString('o')
            }
            $actList = New-Object System.Collections.ArrayList
            [void]$actList.Add($act)
            foreach ($item in $db.activities) { [void]$actList.Add($item) }
            $db['activities'] = $actList
            [void](Sync-ActivityCapacityStatuses $db)
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; activity = $act; db = (Get-PublicDbView $db) }
            return
        }

        if ($Path -match '^/api/admin/activities/([^/]+)/approve-all$' -and $Method -eq 'POST') {
            $actId = [System.Uri]::UnescapeDataString($Matches[1])
            $act = $db.activities | Where-Object { $_['id'] -eq $actId } | Select-Object -First 1
            $count = 0
            foreach ($r in $db.records) {
                if ($r['activityId'] -eq $actId -and $r['status'] -eq 'pending') {
                    $stu = $db.students | Where-Object { $_['id'] -eq $r['studentId'] } | Select-Object -First 1
                    if ($stu -and [bool]$stu['isBanned']) { continue }
                    $r['status'] = 'registered'
                    if ($null -ne $act) { $r['hours'] = [double]$act['hours'] }
                    $r['note'] = 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)'
                    $r['updatedBy'] = 'admin'
                    $count++
                }
            }
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; count = $count; db = (Get-PublicDbView $db) }
            return
        }

        if ($Path -match '^/api/admin/activities/([^/]+)/complete-all$' -and $Method -eq 'POST') {
            $actId = [System.Uri]::UnescapeDataString($Matches[1])
            $act = $db.activities | Where-Object { $_['id'] -eq $actId } | Select-Object -First 1
            $count = 0
            foreach ($r in $db.records) {
                if ($r['activityId'] -eq $actId -and $r['status'] -eq 'registered') {
                    $r['status'] = 'approved'
                    if ($null -ne $act) { $r['hours'] = [double]$act['hours'] }
                    $r['note'] = 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว'
                    $r['updatedBy'] = 'admin'
                    $count++
                }
            }
            [void](Sync-StudentCollectedHours $db)
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; count = $count; db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/admin/records/batch-status') {
            $ids = @($body['ids'])
            $targetStatus = ([string]$body['status']).Trim()
            $customNote = ([string]$body['note']).Trim()
            if ($ids.Count -eq 0) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาเลือกรายการอย่างน้อย 1 รายการ' }
                return
            }
            $defaultNote = switch ($targetStatus) {
                'registered' { 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)' }
                'approved'   { 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว' }
                'rejected'   { 'ไม่อนุมัติ / ไม่ผ่านการเข้าร่วมกิจกรรม' }
                default      { '' }
            }
            $count = 0
            $skippedBanned = 0
            foreach ($r in $db.records) {
                if ($ids -contains $r['id']) {
                    if ($targetStatus -eq 'registered') {
                        $stu = $db.students | Where-Object { $_['id'] -eq $r['studentId'] } | Select-Object -First 1
                        if ($stu -and [bool]$stu['isBanned']) {
                            $skippedBanned++
                            continue
                        }
                    }
                    $r['status'] = $targetStatus
                    if ($customNote) {
                        $r['note'] = $customNote
                    } elseif ($defaultNote) {
                        $r['note'] = $defaultNote
                    }
                    $r['updatedBy'] = 'admin'
                    $count++
                }
            }
            if ($count -eq 0 -and $skippedBanned -gt 0) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'ไม่สามารถอนุมัติสมัครให้นักศึกษาที่ถูกแบนอยู่ได้ กรุณาปลดแบนก่อน' }
                return
            }
            [void](Sync-ActivityCapacityStatuses $db)
            [void](Sync-StudentCollectedHours $db)
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; count = $count; skippedBanned = $skippedBanned; db = (Get-PublicDbView $db) }
            return
        }

        if ($Path -match '^/api/admin/activities/([^/]+)$') {
            $actId = [System.Uri]::UnescapeDataString($Matches[1])
            if ($Method -eq 'PUT') {
                $target = $db.activities | Where-Object { $_['id'] -eq $actId } | Select-Object -First 1
                if ($null -eq $target) {
                    Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบกิจกรรมที่ต้องการแก้ไข' }
                    return
                }
                $actTitle = ([string]$body['title']).Trim()
                $actLocation = ([string]$body['location']).Trim()
                if (-not $actTitle) {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุชื่อกิจกรรม' }
                    return
                }
                if (-not $actLocation) {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุสถานที่จัดกิจกรรม' }
                    return
                }
                $actSemTerm = if ($null -ne $body['semesterTerm'] -and ([string]$body['semesterTerm']).Trim()) { ([string]$body['semesterTerm']).Trim() } elseif ($target['semesterTerm']) { [string]$target['semesterTerm'] } else { [string]$db.settings['semesterTerm'] }
                $actAcadYear = if ($null -ne $body['academicYear'] -and ([string]$body['academicYear']).Trim()) { ([string]$body['academicYear']).Trim() } elseif ($target['academicYear']) { [string]$target['academicYear'] } else { [string]$db.settings['academicYear'] }
                if ($actSemTerm -notin @('1', '2')) {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาเลือกภาคเรียน (เทอม 1 หรือ เทอม 2)' }
                    return
                }
                if ($actAcadYear -notmatch '^\d{4}$') {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)' }
                    return
                }
                $target['title'] = $actTitle
                $target['category'] = ([string]$body['category']).Trim()
                $target['date'] = [string]$body['date']
                $target['time'] = ([string]$body['time']).Trim()
                $target['location'] = $actLocation
                $target['hours'] = [double]$body['hours']
                $target['maxParticipants'] = [int]$body['maxParticipants']
                $target['status'] = [string]$body['status']
                $target['semesterTerm'] = $actSemTerm
                $target['academicYear'] = $actAcadYear
                $target['termLabel'] = (Format-SemesterLabel -Term $actSemTerm -AcademicYear $actAcadYear)
                $target['autoClosedFull'] = $false
                $target['description'] = ([string]$body['description']).Trim()
                [void](Sync-ActivityCapacityStatuses $db)
                Save-Database $db
                Send-JsonResponse $Stream 200 @{ ok = $true; activity = $target; db = (Get-PublicDbView $db) }
                return
            }
            if ($Method -eq 'DELETE') {
                $actList = New-Object System.Collections.ArrayList
                foreach ($item in $db.activities) {
                    if ($item['id'] -ne $actId) { [void]$actList.Add($item) }
                }
                $db['activities'] = $actList
                foreach ($r in $db.records) {
                    if ($r['activityId'] -eq $actId) { $r['activityId'] = $null }
                }
                Save-Database $db
                Send-JsonResponse $Stream 200 @{ ok = $true; db = (Get-PublicDbView $db) }
                return
            }
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/admin/records') {
            $recActId = if ($body['activityId']) { [string]$body['activityId'] } else { $null }
            $recAct = if ($recActId) { $db.activities | Where-Object { $_['id'] -eq $recActId } | Select-Object -First 1 } else { $null }
            $recSemTerm = if ($null -ne $body['semesterTerm'] -and ([string]$body['semesterTerm']).Trim()) { ([string]$body['semesterTerm']).Trim() } elseif ($null -ne $recAct -and $recAct['semesterTerm']) { [string]$recAct['semesterTerm'] } else { [string]$db.settings['semesterTerm'] }
            $recAcadYear = if ($null -ne $body['academicYear'] -and ([string]$body['academicYear']).Trim()) { ([string]$body['academicYear']).Trim() } elseif ($null -ne $recAct -and $recAct['academicYear']) { [string]$recAct['academicYear'] } else { [string]$db.settings['academicYear'] }
            if ($recSemTerm -notin @('1', '2') -or $recAcadYear -notmatch '^\d{4}$') {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุภาคเรียน (เทอม 1 หรือ เทอม 2) และปีการศึกษา พ.ศ. 4 หลัก' }
                return
            }
            $recTermLabel = Format-SemesterLabel -Term $recSemTerm -AcademicYear $recAcadYear
            $rec = @{
                id = (New-ItemId 'rec')
                studentId = [string]$body['studentId']
                activityId = $recActId
                title = ([string]$body['title']).Trim()
                category = ([string]$body['category']).Trim()
                date = [string]$body['date']
                hours = [double]$body['hours']
                status = [string]$body['status']
                note = ([string]$body['note']).Trim()
                semesterTerm = $recSemTerm
                academicYear = $recAcadYear
                termLabel = $recTermLabel
                updatedBy = 'admin'
                createdAt = [DateTime]::UtcNow.ToString('o')
            }
            $recList = New-Object System.Collections.ArrayList
            [void]$recList.Add($rec)
            foreach ($item in $db.records) { [void]$recList.Add($item) }
            $db['records'] = $recList
            [void](Sync-ActivityCapacityStatuses $db)
            [void](Sync-StudentCollectedHours $db)
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; record = $rec; db = (Get-PublicDbView $db) }
            return
        }

        if ($Path -match '^/api/admin/records/([^/]+)$') {
            $recId = [System.Uri]::UnescapeDataString($Matches[1])
            if ($Method -eq 'PUT') {
                $target = $db.records | Where-Object { $_['id'] -eq $recId } | Select-Object -First 1
                if ($null -eq $target) {
                    Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบรายการชั่วโมง' }
                    return
                }
                $recSemTerm = if ($null -ne $body['semesterTerm'] -and ([string]$body['semesterTerm']).Trim()) { ([string]$body['semesterTerm']).Trim() } elseif ($target['semesterTerm']) { [string]$target['semesterTerm'] } else { [string]$db.settings['semesterTerm'] }
                $recAcadYear = if ($null -ne $body['academicYear'] -and ([string]$body['academicYear']).Trim()) { ([string]$body['academicYear']).Trim() } elseif ($target['academicYear']) { [string]$target['academicYear'] } else { [string]$db.settings['academicYear'] }
                if ($recSemTerm -notin @('1', '2') -or $recAcadYear -notmatch '^\d{4}$') {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุภาคเรียน (เทอม 1 หรือ เทอม 2) และปีการศึกษา พ.ศ. 4 หลัก' }
                    return
                }
                $recTermLabel = Format-SemesterLabel -Term $recSemTerm -AcademicYear $recAcadYear
                $target['studentId'] = [string]$body['studentId']
                $target['activityId'] = if ($body['activityId']) { [string]$body['activityId'] } else { $null }
                $target['title'] = ([string]$body['title']).Trim()
                $target['category'] = ([string]$body['category']).Trim()
                $target['date'] = [string]$body['date']
                $target['hours'] = [double]$body['hours']
                $target['status'] = [string]$body['status']
                $target['note'] = ([string]$body['note']).Trim()
                $target['semesterTerm'] = $recSemTerm
                $target['academicYear'] = $recAcadYear
                $target['termLabel'] = $recTermLabel
                if ([bool]$target['termArchived']) {
                    $target['archivedTermLabel'] = $recTermLabel
                }
                $target['updatedBy'] = 'admin'
                [void](Sync-ActivityCapacityStatuses $db)
                [void](Sync-StudentCollectedHours $db)
                Save-Database $db
                Send-JsonResponse $Stream 200 @{ ok = $true; record = $target; db = (Get-PublicDbView $db) }
                return
            }
            if ($Method -eq 'DELETE') {
                $recList = New-Object System.Collections.ArrayList
                foreach ($item in $db.records) {
                    if ($item['id'] -ne $recId) { [void]$recList.Add($item) }
                }
                $db['records'] = $recList
                [void](Sync-ActivityCapacityStatuses $db)
                [void](Sync-StudentCollectedHours $db)
                Save-Database $db
                Send-JsonResponse $Stream 200 @{ ok = $true; db = (Get-PublicDbView $db) }
                return
            }
        }

        if ($Path -match '^/api/admin/students/([^/]+)/hours$' -and $Method -eq 'PUT') {
            $stuId = [System.Uri]::UnescapeDataString($Matches[1])
            $stu = $db.students | Where-Object { $_['id'] -eq $stuId } | Select-Object -First 1
            if ($null -eq $stu) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบนักศึกษา' }
                return
            }
            $val = [Math]::Round([double]$body['hours'], 2)
            if ($val -lt 0) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'จำนวนชั่วโมงต้องเป็นตัวเลขที่ไม่ติดลบ' }
                return
            }
            $approvedSum = 0.0
            foreach ($r in $db.records) {
                if ($r['studentId'] -eq $stuId -and $r['status'] -eq 'approved' -and -not [bool]$r['termArchived']) {
                    $approvedSum += [double]$r['hours']
                }
            }
            $approvedSum = [Math]::Round($approvedSum, 2)
            $stu['manualHoursOffset'] = [Math]::Round(($val - $approvedSum), 2)
            $stu['hours'] = $val
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; student = (Get-PublicStudent $stu); db = (Get-PublicDbView $db) }
            return
        }

        if ($Path -match '^/api/admin/students/([^/]+)/ban$' -and $Method -eq 'PUT') {
            $stuId = [System.Uri]::UnescapeDataString($Matches[1])
            $stu = $db.students | Where-Object { $_['id'] -eq $stuId } | Select-Object -First 1
            if ($null -eq $stu) {
                Send-JsonResponse $Stream 404 @{ ok = $false; error = 'ไม่พบนักศึกษา' }
                return
            }
            $isBanned = [bool]$body['isBanned']
            $reason = if ($isBanned) { ([string]$body['reason']).Trim() } else { '' }
            $nowUtc = [DateTime]::UtcNow
            $days = 0
            $hoursDur = 0
            $minsDur = 0
            $totalMinutes = 0
            $untilStr = ''

            if ($isBanned) {
                $rawUntil = if ($null -ne $body['banUntil']) { ([string]$body['banUntil']).Trim() } else { '' }
                if ($rawUntil) {
                    $parsedUntil = [DateTime]::MinValue
                    $okUntil = [DateTime]::TryParse(
                        $rawUntil,
                        [System.Globalization.CultureInfo]::InvariantCulture,
                        [System.Globalization.DateTimeStyles]::RoundtripKind,
                        [ref]$parsedUntil
                    )
                    if (-not $okUntil) {
                        Send-JsonResponse $Stream 400 @{ ok = $false; error = 'รูปแบบวันและเวลาสิ้นสุด Blacklist ไม่ถูกต้อง' }
                        return
                    }
                    $untilUtc = $parsedUntil.ToUniversalTime()
                    if ($untilUtc -le $nowUtc) {
                        Send-JsonResponse $Stream 400 @{ ok = $false; error = 'วันและเวลาสิ้นสุด Blacklist ต้องอยู่ในอนาคต' }
                        return
                    }
                    $totalMinutes = [int][Math]::Max(1, [Math]::Round(($untilUtc - $nowUtc).TotalMinutes))
                    $days = [int][Math]::Floor($totalMinutes / 1440)
                    $untilStr = $untilUtc.ToString('o')
                } else {
                    if ($null -ne $body['days'] -and "$($body['days'])" -ne '') {
                        if (-not [int]::TryParse("$($body['days'])", [ref]$days) -or $days -lt 0) {
                            Send-JsonResponse $Stream 400 @{ ok = $false; error = 'จำนวนวันที่แบนต้องเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป' }
                            return
                        }
                    }
                    if ($null -ne $body['hours'] -and "$($body['hours'])" -ne '') {
                        if (-not [int]::TryParse("$($body['hours'])", [ref]$hoursDur) -or $hoursDur -lt 0) {
                            Send-JsonResponse $Stream 400 @{ ok = $false; error = 'จำนวนชั่วโมงที่แบนต้องเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป' }
                            return
                        }
                    }
                    if ($null -ne $body['minutes'] -and "$($body['minutes'])" -ne '') {
                        if (-not [int]::TryParse("$($body['minutes'])", [ref]$minsDur) -or $minsDur -lt 0) {
                            Send-JsonResponse $Stream 400 @{ ok = $false; error = 'จำนวนนาทีที่แบนต้องเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป' }
                            return
                        }
                    }
                    $totalMinutes = ($days * 1440) + ($hoursDur * 60) + $minsDur
                    if ($totalMinutes -gt 0) {
                        $days = [int][Math]::Floor($totalMinutes / 1440)
                        $untilStr = $nowUtc.AddMinutes($totalMinutes).ToString('o')
                    }
                }
            }

            $stu['isBanned'] = $isBanned
            $stu['banReason'] = $reason
            $stu['bannedAt'] = if ($isBanned) { $nowUtc.ToString('o') } else { '' }
            $stu['banDays'] = if ($isBanned) { $days } else { 0 }
            $stu['banMinutes'] = if ($isBanned) { $totalMinutes } else { 0 }
            $stu['banUntil'] = $untilStr
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; student = (Get-PublicStudent $stu); db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'PUT' -and $Path -eq '/api/admin/settings') {
            $domList = New-Object System.Collections.ArrayList
            foreach ($d in $body['allowedDomains']) {
                $cleanD = ([string]$d).Trim().ToLowerInvariant()
                if ($cleanD) { [void]$domList.Add($cleanD) }
            }
            $db.settings['allowedDomains'] = $domList
            if ($body['newAdminPasswordHash']) {
                $db.settings['adminPasswordHash'] = [string]$body['newAdminPasswordHash']
            }
            if ($body.ContainsKey('semesterTerm') -or $body.ContainsKey('academicYear')) {
                $newSemTerm = if ($null -ne $body['semesterTerm']) { ([string]$body['semesterTerm']).Trim() } else { '' }
                $newAcadYear = if ($null -ne $body['academicYear']) { ([string]$body['academicYear']).Trim() } else { '' }
                if ($newSemTerm -notin @('1', '2')) {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาเลือกภาคเรียนปัจจุบัน (เทอม 1 หรือ เทอม 2)' }
                    return
                }
                if ($newAcadYear -notmatch '^\d{4}$') {
                    Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)' }
                    return
                }
                $db.settings['semesterTerm'] = $newSemTerm
                $db.settings['academicYear'] = $newAcadYear
                $db.settings['currentSemester'] = (Format-SemesterLabel -Term $newSemTerm -AcademicYear $newAcadYear)
            }
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; db = (Get-PublicDbView $db) }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/admin/reset-semester') {
            $pwHash = if ($null -ne $body['passwordHash']) { ([string]$body['passwordHash']).Trim() } else { '' }
            if (-not $pwHash) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณากรอกรหัสผ่านผู้ดูแลระบบเพื่อยืนยันการรีเซ็ตชั่วโมง' }
                return
            }
            if ($pwHash -ne $db.settings['adminPasswordHash']) {
                Send-JsonResponse $Stream 401 @{ ok = $false; error = 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง ไม่สามารถรีเซ็ตชั่วโมงได้' }
                return
            }

            $newSemTerm = if ($null -ne $body['semesterTerm']) { ([string]$body['semesterTerm']).Trim() } else { '' }
            $newAcadYear = if ($null -ne $body['academicYear']) { ([string]$body['academicYear']).Trim() } else { '' }
            if ($newSemTerm -notin @('1', '2')) {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาเลือกภาคเรียนใหม่ (เทอม 1 หรือ เทอม 2)' }
                return
            }
            if ($newAcadYear -notmatch '^\d{4}$') {
                Send-JsonResponse $Stream 400 @{ ok = $false; error = 'กรุณาระบุปีการศึกษาใหม่เป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)' }
                return
            }

            $nowIso = [DateTime]::UtcNow.ToString('o')
            $prevTerm = if ($null -ne $db.settings['currentSemester']) { ([string]$db.settings['currentSemester']).Trim() } else { '' }
            $newTermLabel = Format-SemesterLabel -Term $newSemTerm -AcademicYear $newAcadYear

            $archivedCount = 0
            if ($null -ne $db.records) {
                foreach ($r in $db.records) {
                    if ($r['status'] -eq 'approved' -and -not [bool]$r['termArchived']) {
                        $r['termArchived'] = $true
                        $r['archivedAt'] = $nowIso
                        if (-not $r['archivedTermLabel']) {
                            if ($r['termLabel']) {
                                $r['archivedTermLabel'] = [string]$r['termLabel']
                            } elseif ($prevTerm) {
                                $r['archivedTermLabel'] = $prevTerm
                            } else {
                                $r['archivedTermLabel'] = (Get-SemesterFromDate ([string]$r['date'])).label
                            }
                        }
                        $archivedCount += 1
                    }
                }
            }

            $resetCount = 0
            if ($null -ne $db.students) {
                foreach ($s in $db.students) {
                    $s['hours'] = 0.0
                    $s['manualHoursOffset'] = 0.0
                    $resetCount += 1
                }
            }

            $prevResetCount = if ($null -ne $db.settings['termResetCount']) { [int]$db.settings['termResetCount'] } else { 0 }
            $db.settings['lastHoursResetAt'] = $nowIso
            $db.settings['termResetCount'] = $prevResetCount + 1
            $db.settings['semesterTerm'] = $newSemTerm
            $db.settings['academicYear'] = $newAcadYear
            $db.settings['currentSemester'] = $newTermLabel

            Save-Database $db
            Send-JsonResponse $Stream 200 @{
                ok = $true
                resetStudentsCount = $resetCount
                archivedRecordsCount = $archivedCount
                db = (Get-PublicDbView $db)
            }
            return
        }

        if ($Method -eq 'POST' -and $Path -eq '/api/admin/import') {
            if ($body['settings'] -and $body['settings']['adminPasswordHash']) {
                $db = $body
            } else {
                $body['settings']['adminPasswordHash'] = $db.settings['adminPasswordHash']
                $db = $body
            }
            [void](Sync-ActivityCapacityStatuses $db)
            [void](Sync-StudentCollectedHours $db)
            Save-Database $db
            Send-JsonResponse $Stream 200 @{ ok = $true; db = (Get-PublicDbView $db) }
            return
        }

        Send-JsonResponse $Stream 404 @{ ok = $false; error = 'API Endpoint not found' }
    } catch {
        Send-JsonResponse $Stream 500 @{ ok = $false; error = $_.Exception.Message }
    } finally {
        [System.Threading.Monitor]::Exit($DbSyncLock)
    }
}

function Handle-TcpClient {
    param([System.Net.Sockets.TcpClient]$Client)
    try {
        $Client.ReceiveTimeout = 10000
        $Client.SendTimeout = 10000
        $stream = $Client.GetStream()
        $req = Read-HttpRequest -Stream $stream
        if ($null -eq $req) { return }

        if (-not $req.Path.StartsWith('/api/')) {
            Send-StaticFile -Stream $stream -RelativePath $req.Path
        } else {
            Invoke-ApiRequest -Stream $stream -Method $req.Method -Path $req.Path -BodyText $req.BodyText
        }
    } catch {
        # ignore abrupt client disconnects
    } finally {
        $Client.Close()
    }
}

[void](Read-Database)

$Listener4 = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$Listener4.Start()

$Listener6 = $null
try {
    $Listener6 = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::IPv6Loopback, $Port)
    $Listener6.Start()
} catch {
    $Listener6 = $null
}

$DisplayUrl = "http://localhost:$Port/"
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  ระบบเก็บชั่วโมงกิจกรรม (PKRU) กำลังทำงานที่: $DisplayUrl" -ForegroundColor Green
Write-Host "  หน้านักศึกษา : ${DisplayUrl}index.html" -ForegroundColor White
Write-Host "  หน้าแอดมิน   : ${DisplayUrl}admin.html" -ForegroundColor Yellow
Write-Host "  ฐานข้อมูล    : $DbPath" -ForegroundColor Gray
Write-Host "  กด Ctrl+C เพื่อหยุดการทำงานของเซิร์ฟเวอร์" -ForegroundColor Gray
Write-Host "==========================================================" -ForegroundColor Cyan

if (-not $NoOpenBrowser) {
    Start-Process "${DisplayUrl}index.html"
}

try {
    while ($true) {
        if ($Listener4.Pending()) {
            $c = $Listener4.AcceptTcpClient()
            Handle-TcpClient -Client $c
        } elseif ($null -ne $Listener6 -and $Listener6.Pending()) {
            $c6 = $Listener6.AcceptTcpClient()
            Handle-TcpClient -Client $c6
        } else {
            Start-Sleep -Milliseconds 15
        }
    }
} finally {
    $Listener4.Stop()
    if ($null -ne $Listener6) { $Listener6.Stop() }
}
