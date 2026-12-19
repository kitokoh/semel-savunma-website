#!/usr/bin/env bash
# Ubuntu 24.04, dedicated outgoing Postfix only. No application activation.
set -euo pipefail
domain=semelsavunma.com.tr
selector=vds2026
dir=/etc/opendkim/keys/$domain
key=$dir/$selector.private
fail() { echo "$*" >&2; exit 1; }
case "${1:-}" in
  prepare|configure|check) ;;
  *) fail "Usage: sudo bash semel-mail.sh prepare|configure|check" ;;
esac
[[ $EUID == 0 ]] || fail "Root requis"
if [[ $1 == prepare ]]; then
  apt-get install -y opendkim opendkim-tools dnsutils
  install -d -m 0750 -o root -g opendkim "$dir"
  if [[ ! -e $key && ! -e $dir/$selector.txt ]]; then
    (umask 077; opendkim-genkey -b 2048 -D "$dir" -s "$selector" -d "$domain")
    chown opendkim:opendkim "$key"
    chmod 0600 "$key"
  fi
  [[ -s $key && -s $dir/$selector.txt ]] || fail "Paire DKIM incomplète"
  cat "$dir/$selector.txt"
  exit 0
fi
[[ $(dig +short A mail.$domain) == 193.111.76.178 ]] || fail "A incorrect"
opendkim-testkey -d "$domain" -s "$selector" -k "$key" -vvv
if [[ $1 == check ]]; then
  [[ $(dig +short -x 193.111.76.178) == mail.$domain. ]] || fail "PTR incorrect"
  dig +short TXT "$domain"
  dig +short TXT "_dmarc.$domain"
  for unit in opendkim postfix@- semel-mail.socket; do systemctl is-active "$unit"; done
  curl -q --noproxy '*' --max-time 8 --unix-socket /run/semel-mail/smtp.sock --request NOOP smtp://localhost
  exit 0
fi
[[ ${SEMEL_OUTBOUND_ONLY:-} == yes ]] || fail "Confirmer un serveur dédié sortant avec SEMEL_OUTBOUND_ONLY=yes"
[[ ${SEMEL_APP_GID:-} =~ ^[1-9][0-9]*$ ]] || fail "Vérifier SEMEL_APP_GID"
[[ $(getent group semel-mail | cut -d: -f3) == "$SEMEL_APP_GID" ]] || fail "GID du groupe semel-mail incorrect"
[[ -x /usr/lib/systemd/systemd-socket-proxyd ]] || fail "proxyd absent"
filters=$(postconf -h relayhost smtpd_milters non_smtpd_milters)
[[ -z $filters ]] || fail "Relais ou filtre existant"
queue=$(postqueue -j)
[[ -z $queue ]] || fail "File non vide"
for file in /etc/systemd/system/semel-mail.{socket,service} /run/semel-mail/smtp.sock; do
  [[ ! -e $file ]] || fail "Existe déjà: $file"
done
backup=$(mktemp -d /root/semel-mail.XXXXXX)
echo "Sauvegarde $backup"
cp -a /etc/postfix/{main,master}.cf /etc/opendkim.conf "$backup/"
rollback() {
  trap - ERR
  set +e
  systemctl disable --now semel-mail.socket
  systemctl stop semel-mail.service
  for unit in /etc/systemd/system/semel-mail.{socket,service}; do
    if [[ -f $unit ]]; then mv "$unit" "$backup/"; fi
  done
  systemctl daemon-reload
  cp -a "$backup/main.cf" /etc/postfix/
  cp -a "$backup/opendkim.conf" /etc/
  systemctl restart opendkim postfix
  fail "Échec. Contrôler la restauration depuis $backup"
}
trap rollback ERR
cat >/etc/opendkim.conf <<EOF
Syslog yes
PidFile /run/opendkim/opendkim.pid
UserID opendkim
UMask 007
Mode s
Canonicalization relaxed/relaxed
Domain $domain
Selector $selector
KeyFile $key
Socket inet:8891@127.0.0.1
EOF
opendkim -n
systemctl restart opendkim
postconf -e "myhostname = mail.$domain" 'inet_protocols = ipv4' 'inet_interfaces = loopback-only' \
  'mydestination = $myhostname, localhost.localdomain, localhost' 'mynetworks = 127.0.0.0/8' \
  'smtpd_relay_restrictions = permit_mynetworks, reject_unauth_destination' \
  'smtp_tls_security_level = encrypt' 'smtpd_milters = inet:127.0.0.1:8891' \
  'non_smtpd_milters = $smtpd_milters' 'milter_default_action = tempfail'
postfix check
systemctl restart postfix
cat >/etc/systemd/system/semel-mail.socket <<EOF
[Socket]
ListenStream=/run/semel-mail/smtp.sock
SocketMode=0660
SocketGroup=$SEMEL_APP_GID
DirectoryMode=0755
RemoveOnStop=yes
[Install]
WantedBy=sockets.target
EOF
cat >/etc/systemd/system/semel-mail.service <<EOF
[Unit]
After=postfix.service
Requires=postfix.service
[Service]
ExecStart=/usr/lib/systemd/systemd-socket-proxyd 127.0.0.1:25
DynamicUser=yes
User=semel-proxy
NoNewPrivileges=yes
EOF
systemctl daemon-reload
systemctl enable --now semel-mail.socket
systemctl is-active opendkim
systemctl is-active postfix@-
curl -q --noproxy '*' --max-time 8 --unix-socket /run/semel-mail/smtp.sock --request NOOP smtp://localhost
trap - ERR
