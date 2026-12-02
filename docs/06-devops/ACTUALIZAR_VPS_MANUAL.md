# Guía Rápida: Subir Cambios y Actualizar el VPS (Manual)

**Ruta del proyecto en el VPS:** `/var/www/sequix`  
**Compose usado (puerto 8080 aislado):** `docker-compose.ip.yml`  
**URL actual de pruebas:** `http://179.236.90.190:8080`

---

## 1. En tu PC (Subir cambios a GitHub)
```powershell
git add .
git commit -m "descripcion de los cambios"
git push origin main
```

---

## 2. En el VPS (Actualizar y desplegar)
Conéctate por SSH:
```powershell
ssh root@179.236.90.190
```

Una vez dentro, ejecuta:
```bash
cd /var/www/sequix
git pull origin main
docker compose -f docker-compose.ip.yml up -d --build
docker compose -f docker-compose.ip.yml exec server npm run db:migrate --workspace=@sequence/db
```

*(Si `git pull` te pide credenciales y el repo es privado, usa tu usuario de GitHub y tu Personal Access Token como contraseña).*

---

## 3. Comandos Útiles de Revisión
```bash
# Ver estado de los contenedores de Sequix
docker compose -f docker-compose.ip.yml ps

# Ver logs en vivo del servidor o web
docker compose -f docker-compose.ip.yml logs -f server
docker compose -f docker-compose.ip.yml logs -f web

# Verificar salud del servidor
curl http://localhost:8080/health

# Apagar Sequix sin borrar la base de datos (por si quieres pausarlo)
docker compose -f docker-compose.ip.yml down
```
