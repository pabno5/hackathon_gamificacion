#!/usr/bin/env bash
# Prepara un VPS Ubuntu 24.04 (Oracle Cloud, ARM64) para la pila de producción.
# Tarea 3.2 del plan de despliegue: endurecimiento y Docker.
#
# Uso, en el VPS, con el usuario que entra por SSH (ubuntu):
#   sudo bash despliegue/servidor/preparar-servidor.sh
#
# Se puede repetir sin daño. Qué hace:
#   - Actualiza el sistema y deja activas las actualizaciones automáticas de
#     seguridad (con reinicio a las 08:30 UTC = 3:30 a. m. en Colombia si hace falta).
#   - SSH solo con llave: sin contraseñas y sin entrar como root.
#   - Cortafuegos del sistema: abre 80 y 443 (el 22 ya viene abierto en Oracle).
#   - fail2ban: bloquea por una hora las IP con 5 intentos fallidos de SSH.
#   - Zona horaria UTC y 2 GB de swap.
#   - Docker y Docker Compose desde el repositorio oficial, con rotación de logs.
set -euo pipefail

paso() { echo; echo "==> $*"; }
fallo() { echo "ERROR: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fallo "ejecutar con sudo"
# shellcheck disable=SC1091
. /etc/os-release
[ "${ID:-}" = ubuntu ] || fallo "este script es para Ubuntu (se probó con 24.04)"
USUARIO="${SUDO_USER:-ubuntu}"
CASA=$(getent passwd "$USUARIO" | cut -d: -f6)

# Antes de quitar el acceso por contraseña: el usuario debe tener su llave.
[ -s "$CASA/.ssh/authorized_keys" ] || fallo "$USUARIO no tiene llave en $CASA/.ssh/authorized_keys; no se desactiva el acceso por contraseña"

export DEBIAN_FRONTEND=noninteractive
APT_OPC=(-y -q -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold)

paso "Actualizando el sistema"
echo "iptables-persistent iptables-persistent/autosave_v4 boolean true" | debconf-set-selections
echo "iptables-persistent iptables-persistent/autosave_v6 boolean true" | debconf-set-selections
apt-get update -q
apt-get "${APT_OPC[@]}" upgrade
apt-get "${APT_OPC[@]}" install ca-certificates curl git openssl fail2ban python3-systemd \
    unattended-upgrades iptables-persistent netfilter-persistent

paso "Zona horaria UTC"
timedatectl set-timezone Etc/UTC

paso "Actualizaciones automáticas de seguridad"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF
# Después de la copia de seguridad de las 08:00 UTC. Los contenedores vuelven
# solos tras un reinicio (restart: unless-stopped).
cat > /etc/apt/apt.conf.d/52cardenas-unattended <<'EOF'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "08:30";
EOF

paso "SSH solo con llave"
# Los archivos de sshd_config.d se leen en orden y gana el primer valor:
# 10-... se impone a 50-cloud-init.conf.
cat > /etc/ssh/sshd_config.d/10-cardenas.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
MaxAuthTries 3
X11Forwarding no
EOF
mkdir -p /run/sshd
sshd -t || fallo "la configuración de SSH no es válida; revisar /etc/ssh/sshd_config.d/10-cardenas.conf"
systemctl reload ssh

paso "Cortafuegos del sistema (80 y 443)"
# La imagen de Ubuntu de Oracle trae reglas de iptables que rechazan todo salvo
# el 22 (regla REJECT al final de INPUT). Las nuevas van antes de esa regla.
# Además hay que abrir los puertos en la lista de seguridad de la red en la
# consola de Oracle (ver despliegue/SERVIDOR.md).
cambio=0
abrir() {
    local proto=$1 puerto=$2 pos
    iptables -C INPUT -p "$proto" -m state --state NEW -m "$proto" --dport "$puerto" -j ACCEPT 2>/dev/null && return 0
    pos=$(iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" { print $1; exit }')
    if [ -n "$pos" ]; then
        iptables -I INPUT "$pos" -p "$proto" -m state --state NEW -m "$proto" --dport "$puerto" -j ACCEPT
    else
        iptables -A INPUT -p "$proto" -m state --state NEW -m "$proto" --dport "$puerto" -j ACCEPT
    fi
    echo "abierto $puerto/$proto"
    cambio=1
}
abrir tcp 80
abrir tcp 443
abrir udp 443   # HTTP/3
if [ "$cambio" = 1 ]; then netfilter-persistent save; else echo "sin cambios"; fi
reglas=$(iptables -L INPUT -n)
if ! grep -q REJECT <<<"$reglas" && grep -q '^Chain INPUT (policy ACCEPT' <<<"$reglas"; then
    echo "AVISO: INPUT acepta todo por defecto. En Oracle el filtro lo hace la lista de seguridad; revísela."
fi

paso "fail2ban para SSH"
cat > /etc/fail2ban/jail.d/cardenas.local <<'EOF'
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
EOF
systemctl enable fail2ban >/dev/null
systemctl restart fail2ban
sleep 2
fail2ban-client status sshd >/dev/null || fallo "fail2ban no quedó vigilando SSH (journalctl -u fail2ban)"

paso "Swap de 2 GB"
if [ -n "$(swapon --show --noheadings)" ]; then
    echo "ya hay swap"
else
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
echo 'vm.swappiness=10' > /etc/sysctl.d/90-cardenas.conf
sysctl -q -p /etc/sysctl.d/90-cardenas.conf

paso "Docker"
# Rotación de logs: sin esto los logs de los contenedores crecen hasta llenar el disco.
mkdir -p /etc/docker
DAEMON='{ "log-driver": "local", "log-opts": { "max-size": "10m", "max-file": "5" } }'
reiniciar_docker=0
if [ "$(cat /etc/docker/daemon.json 2>/dev/null)" != "$DAEMON" ]; then
    echo "$DAEMON" > /etc/docker/daemon.json
    reiniciar_docker=1
fi
if ! command -v docker >/dev/null; then
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
        > /etc/apt/sources.list.d/docker.list
    apt-get update -q
    apt-get "${APT_OPC[@]}" install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
    reiniciar_docker=0
fi
systemctl enable docker >/dev/null
[ "$reiniciar_docker" = 1 ] && systemctl restart docker
usermod -aG docker "$USUARIO"

paso "Listo"
echo "Docker:  $(docker --version)"
echo "Compose: $(docker compose version)"
echo "Swap:    $(free -h | awk '/^Swap/ { print $2 }')"
echo "Puertos abiertos en el sistema: $(iptables -L INPUT -n | grep -oE 'dpt:[0-9]+' | sort -u | tr '\n' ' ')"
echo
echo "Cierre la sesión SSH y vuelva a entrar para usar docker sin sudo."
echo "Antes de cerrar esta sesión, compruebe en OTRA terminal que puede entrar por SSH."
