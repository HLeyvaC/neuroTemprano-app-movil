# NeuroTemprano — entrega app móvil + API

Paquete académico para **Desarrollo de Aplicaciones Móviles** (ITH).  
Incluye la app Flutter y el backend NestJS compartido con la tesis, **sin** web Angular ni ML.

**Repositorio:** https://github.com/HLeyvaC/neuroTemprano-app-movil

## Empezar aquí

1. Clone el repo:

```powershell
git clone https://github.com/HLeyvaC/neuroTemprano-app-movil.git
cd neuroTemprano-app-movil
```

2. Lea: **[INSTRUCTIVO-PROFESOR.md](INSTRUCTIVO-PROFESOR.md)** (guía completa).

3. Arranque en PowerShell (desde esta carpeta):

```powershell
.\scripts\01-preparar.ps1      # una vez (copia api/.env.example → api/.env)
.\scripts\02-iniciar-api.ps1    # terminal 1 (dejar abierta)
.\scripts\03-iniciar-mobile.ps1 # terminal 2 (emulador Android encendido)
```

**Login demo:** `doctor@neurotemprano.demo` / `DoctorDemo123!`

> `api/.env` **no** se sube a GitHub. El script de preparación lo genera desde `.env.example`. Ajuste `DB_PASSWORD` si usa PostgreSQL local.

## Contenido

```
neuroTemprano-app-movil/
  INSTRUCTIVO-PROFESOR.md   ← guía paso a paso
  LEEME.txt                 ← resumen corto
  docker-compose.yml        ← PostgreSQL local (puerto 5433)
  scripts/                  ← preparar / API / Flutter
  api/                      ← NestJS
  mobile/                   ← Flutter
  docs/                     ← informe DOCX + capturas
```

## Informe

`docs/INFORME-APP-MOVIL-FLUTTER.docx`
