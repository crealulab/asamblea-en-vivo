# 1. Preparar el ordenador

Se hace una sola vez por ordenador. Todo es gratuito.

## 1.1 Node.js (incluye npm)

1. Entra en <https://nodejs.org> y descarga la versión **LTS** para Windows.
2. Instálala con las opciones por defecto.
3. Abre **PowerShell** (tecla Windows, escribe `PowerShell`, Intro) y comprueba:

```powershell
node -v
```

```powershell
npm -v
```

Debe salir un número de versión. El proyecto necesita **Node 20 o superior**. En nuestro equipo: `v24.11.1` y `11.6.2`.

⚠️ Si sale «no se reconoce como nombre de un cmdlet», cierra y vuelve a abrir PowerShell. Si sigue, reinstala Node marcando «Add to PATH».

## 1.2 Git

Tienes dos opciones (puedes tener las dos):

- **Git para Windows** (<https://git-scm.com/download/win>): instala el comando `git` para la terminal. Recomendado para seguir este manual.
- **GitHub Desktop** (<https://desktop.github.com>): programa con ventanas. Trae su propio Git interno, pero **no** lo añade a la terminal.

Comprueba en PowerShell:

```powershell
git --version
```

⚠️ **Problema que tuvimos**: en este ordenador solo estaba GitHub Desktop, así que `git` no se reconocía en la terminal. Lo resolvimos usando el Git que trae GitHub Desktop con su ruta completa:

```powershell
& "$env:LOCALAPPDATA\GitHubDesktop\app-3.5.6\resources\app\git\cmd\git.exe" --version
```

💡 La solución definitiva es instalar Git para Windows; así `git` funciona directamente.

### Tu identidad en Git

Cada commit lleva un nombre y un correo. Puedes configurarlos **solo para este proyecto** (recomendado si tienes varias cuentas de GitHub) desde la carpeta del proyecto:

```powershell
git config user.name "crealulab"
```

```powershell
git config user.email "tu-correo@ejemplo.com"
```

Sin `--global` solo afecta a este repositorio. Con `--global` afectaría a todos los proyectos del ordenador.

## 1.3 Un editor de código

Recomendado: **Visual Studio Code** (<https://code.visualstudio.com>). Extensiones útiles:

- *Tailwind CSS IntelliSense*: autocompleta las clases de Tailwind.
- *ESLint/Oxc*: marca errores de estilo de código.

Para abrir el proyecto: en VS Code, *Archivo › Abrir carpeta* y eliges `C:\Users\Lu\Documents\GitHub\asamblea-en-vivo`.

## 1.4 Cuentas

- **GitHub**: la cuenta `crealulab`, con la que se guarda el repositorio.
- **Supabase** y **Netlify**: se crearán en los hitos 3 y 5 (se puede entrar con la cuenta de GitHub).

## Comprobación final

| Comando | Debe mostrar |
| --- | --- |
| `node -v` | `v20` o superior |
| `npm -v` | un número de versión |
| `git --version` | `git version 2.x` |
