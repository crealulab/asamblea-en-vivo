# 3. Guardar el proyecto en GitHub

**Objetivo**: que el proyecto tenga historial con Git desde el primer momento y una copia privada en GitHub, en la cuenta `crealulab`.

## 3.1 Iniciar Git y hacer el primer commit

Dentro de la carpeta del proyecto:

```powershell
git init -b main
```

Crea el repositorio con la rama principal llamada `main`.

```powershell
git config user.name "crealulab"
```

```powershell
git config user.email "tu-correo@ejemplo.com"
```

Identidad **solo para este proyecto** (sin `--global`). Así no se mezcla con otras cuentas de GitHub que tengas en el ordenador.

```powershell
git add .
```

Prepara todos los archivos para el commit. Los que están en `.gitignore` (`node_modules`, `dist`, `.env`) se ignoran solos.

```powershell
git status
```

Revisa la lista antes de confirmar: **no debe aparecer ningún `.env`**.

```powershell
git commit -m "Hito 1: esqueleto del proyecto con identidad visual CreaLu"
```

### Buenas prácticas de commits

- **Pequeños**: un commit por cada paso que funciona.
- **Mensaje en español y claro**: qué cambia, no cómo. Ejemplos: «Hito 2: motor de reglas de quórum y mayorías», «Manual: capítulo de GitHub».
- Comprueba antes con `npm run build` que todo compila.

Para ver el historial:

```powershell
git log --oneline
```

## 3.2 Crear el repositorio en GitHub

1. Entra en <https://github.com/new> **con la sesión de la cuenta correcta** (`crealulab`). Lo verás arriba a la derecha, en la foto de perfil.
2. *Repository name*: `asamblea-en-vivo`.
3. Marca **Private**.
4. **No** marques «Add a README», «.gitignore» ni «license»: el repositorio debe estar vacío, porque ya tenemos esos archivos.
5. Pulsa **Create repository**.

## 3.3 Conectar y subir

```powershell
git remote add origin https://crealulab@github.com/crealulab/asamblea-en-vivo.git
```

`origin` es el nombre habitual del repositorio remoto. Poner `crealulab@` delante de `github.com` le dice a Git **con qué usuario** iniciar sesión, útil si hay varias cuentas en el ordenador.

```powershell
git push -u origin main
```

La primera vez se abre una página de GitHub en el navegador para autorizar a **Git Credential Manager** (el gestor de credenciales de Git). Acepta **con la cuenta crealulab**. Git guarda la autorización y las siguientes subidas no la piden. `-u` deja recordado que `main` se sube a `origin`, así que después basta con:

```powershell
git push
```

### Alternativa sin terminal: GitHub Desktop

1. *File › Options › Accounts*: comprueba que la sesión es `crealulab`.
2. *File › Add local repository* y elige la carpeta del proyecto.
3. *Publish repository* (o *Push origin* si ya existe el remoto), con **Keep this code private** marcado.

## 3.4 Problemas que tuvimos y cómo se resolvieron

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `git : El término 'git' no se reconoce…` | Solo estaba GitHub Desktop; su Git no está en la terminal. | Usar la ruta completa del Git de GitHub Desktop o instalar Git para Windows (capítulo 1). |
| El commit aparecía con otra cuenta como autora | La configuración global de Git tenía otra identidad. | `git config user.name/user.email` **local** y rehacer el commit con `git commit --amend --no-edit --reset-author`. |
| `info: please complete authentication in your browser...` y no avanza | La página de autorización se abrió en una pestaña que nadie vio. | Buscar la pestaña de GitHub en el navegador predeterminado y pulsar **Authorize**. Si no aparece, `Ctrl+C` y repetir el `git push`. |
| `User canceled device code authentication` | Se cerró la ventana del código antes de autorizar. | Repetir el push y no cerrar la ventana hasta autorizar en <https://github.com/login/device>. |
| `remote: Repository not found.` | El repositorio no existía todavía, o se autorizó con una cuenta que no tiene acceso a él. | Crear el repositorio (3.2) con la cuenta `crealulab` y autorizar con esa misma cuenta. |

💡 Para forzar el modo de autorización por navegador (el que funcionó):

```powershell
git -c credential.gitHubAuthModes=browser push -u origin main
```

⚠️ **Nunca** copies tokens ni contraseñas en archivos del proyecto, en mensajes de commit ni en chats.

## 3.5 Comprobar

```powershell
git ls-remote origin main
```

Debe mostrar el mismo código de commit que:

```powershell
git rev-parse HEAD
```

En <https://github.com/crealulab/asamblea-en-vivo> verás los archivos y la etiqueta **Private** junto al nombre.
