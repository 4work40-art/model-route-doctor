param([ValidateSet('seal','open')][string]$Mode)
$ErrorActionPreference='Stop'
try {
    Add-Type -AssemblyName System.Security
    $inputBytes=[Convert]::FromBase64String([Console]::In.ReadToEnd())
    $purpose=[Text.Encoding]::UTF8.GetBytes('ModelRouteDoctor/Context/v1')
    $scope=[Security.Cryptography.DataProtectionScope]::CurrentUser
    if ($Mode -eq 'seal') {
        $outputBytes=[Security.Cryptography.ProtectedData]::Protect($inputBytes,$purpose,$scope)
    } else {
        $outputBytes=[Security.Cryptography.ProtectedData]::Unprotect($inputBytes,$purpose,$scope)
    }
    [Console]::Out.Write([Convert]::ToBase64String($outputBytes))
} catch {
    exit 1
}
