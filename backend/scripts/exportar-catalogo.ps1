$ErrorActionPreference = 'Stop'

# Lee exclusivamente el catalogo de octano en esta computadora.
$configPath = Join-Path $PSScriptRoot '../.env.properties'
$localConfig = @{}
if (Test-Path -LiteralPath $configPath) {
    $localConfig = ConvertFrom-StringData (Get-Content -LiteralPath $configPath -Raw)
}
$dbUser = if ($env:DB_USERNAME) { $env:DB_USERNAME } elseif ($localConfig.DB_USERNAME) { $localConfig.DB_USERNAME } else { 'postgres' }
$dbPassword = if ($env:DB_PASSWORD) { $env:DB_PASSWORD } else { $localConfig.DB_PASSWORD }
if (-not $dbPassword) { throw 'Falta DB_PASSWORD en backend/.env.properties o en el entorno.' }
$psql = Join-Path $env:ProgramFiles 'PostgreSQL/18/bin/psql.exe'
if (-not (Test-Path -LiteralPath $psql)) { throw 'No se encontro psql de PostgreSQL 18.' }

# Los nombres se escapan en PostgreSQL con %L. Los IDs del destino se resuelven
# por nombre; no se copian IDs locales ni se alteran secuencias o datos existentes.
$consulta = @'
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM octano.marca) THEN
        RAISE EXCEPTION 'El catalogo local de marcas esta vacio';
    END IF;
END $$;
SELECT 'BEGIN;';
SELECT 'SET LOCAL standard_conforming_strings = on;';
SELECT format('INSERT INTO octano.marca(nombre) VALUES (%L) ON CONFLICT DO NOTHING;', nombre)
FROM octano.marca ORDER BY id;
SELECT format('INSERT INTO octano.modelo(marca_id,nombre) SELECT id,%L FROM octano.marca WHERE lower(nombre)=lower(%L) ON CONFLICT DO NOTHING;', mo.nombre, ma.nombre)
FROM octano.modelo mo JOIN octano.marca ma ON ma.id=mo.marca_id ORDER BY mo.id;
SELECT format('INSERT INTO octano.version_vehiculo(modelo_id,nombre) SELECT mo.id,%L FROM octano.modelo mo JOIN octano.marca ma ON ma.id=mo.marca_id WHERE lower(ma.nombre)=lower(%L) AND lower(mo.nombre)=lower(%L) ON CONFLICT DO NOTHING;', v.nombre, ma.nombre, mo.nombre)
FROM octano.version_vehiculo v JOIN octano.modelo mo ON mo.id=v.modelo_id
JOIN octano.marca ma ON ma.id=mo.marca_id ORDER BY v.id;
SELECT 'COMMIT;';
COMMIT;
'@

$outputDirectory = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../tmp'))
[IO.Directory]::CreateDirectory($outputDirectory) | Out-Null
$outputPath = Join-Path $outputDirectory ('catalogo-neon-' + [guid]::NewGuid().ToString('N') + '.sql')
$previousPassword = $env:PGPASSWORD
$previousEncoding = $env:PGCLIENTENCODING
try {
    $env:PGPASSWORD = $dbPassword
    $env:PGCLIENTENCODING = 'UTF8'
    & $psql -X -w -q -A -t -h 127.0.0.1 -p 5432 -U $dbUser -d octano -v ON_ERROR_STOP=1 -o $outputPath -c $consulta
    if ($LASTEXITCODE -ne 0) {
        Remove-Item -LiteralPath $outputPath -ErrorAction SilentlyContinue
        throw 'No se exporto el catalogo. Revisa el error de PostgreSQL anterior.'
    }
    Write-Output "Catalogo exportado: $outputPath"
    Write-Output 'El archivo solo contiene marcas, modelos y versiones. Ejecutalo en Neon SQL Editor.'
} finally {
    $env:PGPASSWORD = $previousPassword
    $env:PGCLIENTENCODING = $previousEncoding
}
