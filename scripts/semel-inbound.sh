#!/usr/bin/env bash
# Ubuntu 24.04 / Dovecot 2.3. Dedicated Semel host, after semel-mail.sh.
set -euo pipefail
umask 077
domain=semelsavunma.com.tr
host=mail.$domain
base=/var/vmail/semel
config=/etc/semel-inbound
[[ $EUID == 0 ]] || exit 1
fail() { echo "$*" >&2; exit 1; }

certificate() {
  local volume crt key tmp
  volume=$(docker volume inspect semel_caddy_data --format '{{.Mountpoint}}')
  [[ -d $volume/caddy/certificates ]] || fail "Volume Caddy absent"
  crt=$(find "$volume/caddy/certificates" -type f -name "$host.crt" -print -quit)
  [[ -s $crt ]] || fail "Certificat Caddy absent"
  key=${crt%.crt}.key
  [[ -s $key ]] || fail "Paire TLS absente"
  openssl x509 -in "$crt" -noout -checkhost "$host" -checkend 86400
  openssl verify -verify_hostname "$host" -untrusted "$crt" "$crt"
  cmp <(openssl x509 -in "$crt" -pubkey -noout) <(openssl pkey -in "$key" -pubout)
  if cmp -s "$crt" "$config/fullchain.pem" && cmp -s "$key" "$config/key.pem"; then return; fi
  tmp=$(mktemp -d "$config/tls.XXXXXX")
  install -m 0600 "$crt" "$tmp/fullchain.pem"
  install -m 0600 "$key" "$tmp/key.pem"
  mv "$tmp/key.pem" "$config/key.pem"
  mv "$tmp/fullchain.pem" "$config/fullchain.pem"
  rmdir "$tmp"
  if [[ -f $config/ready ]]; then
    systemctl reload postfix
    systemctl reload dovecot
  fi
}

# A password reset must never be exposed as a web-app-to-root operation.
# Restrict it to the known mailboxes and the installed private passwd-file store.
password_reset() (
  set +x
  local account=${1:-} dovecot_gid hash tmp=""
  [[ $# == 1 && ($account == contact || $account == info) ]] || fail "contact ou info"
  [[ -t 0 ]] || fail "Console interactive requise"
  dovecot_gid=$(getent group dovecot | cut -d: -f3)
  [[ $dovecot_gid =~ ^[0-9]+$ ]] || fail "Groupe Dovecot non vérifié"
  [[ -d $config && ! -L $config && $(stat -c '%u:%g:%a' "$config") == "0:$dovecot_gid:710" ]] ||
    fail "Répertoire de mots de passe non vérifié"
  [[ -f $config/ready && ! -L $config/ready && $(stat -c '%u' "$config/ready") == 0 ]] ||
    fail "Installation non vérifiée"
  [[ -f $config/users && ! -L $config/users && $(stat -c '%u:%g:%a:%h' "$config/users") == "0:$dovecot_gid:640:1" ]] ||
    fail "Fichier de mots de passe non vérifié"
  if [[ -e $config/password.lock || -L $config/password.lock ]]; then
    [[ -f $config/password.lock && ! -L $config/password.lock &&
       $(stat -c '%u:%a:%h' "$config/password.lock") == "0:600:1" ]] ||
      fail "Verrou de mots de passe non vérifié"
  fi
  exec 9>"$config/password.lock"
  flock -w 15 9 || fail "Autre modification en cours"
  # Fail rather than leave an old credential accepted by an auth cache.
  [[ $(doveconf -h auth_cache_size) == 0 ]] || fail "Cache Dovecot actif ou non vérifié"
  [[ $(awk -F: -v u="$account@$domain" '$1==u {n++} END {print n+0}' "$config/users") -le 1 ]] ||
    fail "Compte présent plusieurs fois, correction manuelle nécessaire"
  # Dovecot prompts on the operator's console; do not accept secrets on argv
  # or stdin files, print the hash, or log the credential.
  hash=$(doveadm pw -s SHA512-CRYPT) || fail "Mot de passe non modifié"
  [[ $hash =~ ^\{SHA512-CRYPT\}\$6\$(rounds=[0-9]+\$)?[./A-Za-z0-9]{1,16}\$[./A-Za-z0-9]{86}$ ]] ||
    fail "Empreinte non conforme"
  trap '[[ -z $tmp ]] || rm -f -- "$tmp"' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  tmp=$(mktemp "$config/users.XXXXXX")
  awk -F: -v u="$account@$domain" '$1 != u' "$config/users" > "$tmp"
  printf '%s@%s:%s\n' "$account" "$domain" "$hash" >> "$tmp"
  chown root:"$dovecot_gid" "$tmp"
  chmod 0640 "$tmp"
  mv -T -- "$tmp" "$config/users"
  tmp=""
  echo "MAILBOX_PASSWORD_REPLACED : nouvelles authentifications uniquement ; sessions IMAP existantes non révoquées."
)

case "${1:-}" in
cert) certificate; exit ;;
password) password_reset "${@:2}"; exit ;;
install) ;;
*) fail "Usage: semel-inbound.sh install | cert | password contact | password info" ;;
esac

[[ $(postconf -h myhostname) == "$host" && $(postconf -h inet_interfaces) == loopback-only ]] || fail "Postfix sortant attendu"
[[ ! -e $config && ! -e /etc/dovecot/dovecot.conf && ! -e $base ]] || fail "Installation existante, vérifier manuellement"
# Resolve Postfix parameter references and stop if the configuration is unreadable.
virtual_config=$(postconf -hx virtual_mailbox_domains virtual_mailbox_maps) || fail "Configuration Postfix illisible"
[[ -z $virtual_config ]] || fail "Domaines virtuels déjà actifs"
queue=$(postqueue -j)
[[ -z $queue ]] || fail "File Postfix non vide"
systemctl is-active opendkim
systemctl is-active semel-mail.socket
systemctl is-active cron
install -d -m 0700 "$config"
certificate
cp -a /etc/postfix/{main,master}.cf "$config/"
# Prevent a transient listener with the package defaults.
systemctl mask dovecot.service dovecot.socket
umask 022
DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends dovecot-imapd rspamd
[[ $(dovecot --version) == 2.3.* ]] || fail "Dovecot 2.3 requis"
cp -a /etc/dovecot/dovecot.conf "$config/"
systemctl enable --now rspamd
ss -lnt | grep -F '127.0.0.1:11332' || fail "Filtre SMTP indisponible"
useradd --system --user-group --home-dir "$base" --no-create-home --shell /usr/sbin/nologin semelmail
uid=$(id -u semelmail)
gid=$(id -g semelmail)
install -d -o semelmail -g semelmail -m 0700 "$base"
for folder in contact info info/.Rejets; do
  install -d -o semelmail -g semelmail -m 0700 "$base/$folder"{,/cur,/new,/tmp}
done
printf 'Rejets\n' > "$base/info/subscriptions"
chmod 0600 "$base/info/subscriptions"
chown semelmail:semelmail "$base/info/subscriptions"
chown root:dovecot "$config"
chmod 0710 "$config"
install -o root -g dovecot -m 0640 /dev/null "$config/users"
cat > /etc/dovecot/dovecot.conf <<EOF
protocols = imap
listen = 0.0.0.0
ssl = required
ssl_min_protocol = TLSv1.2
ssl_cert = <$config/fullchain.pem
ssl_key = <$config/key.pem
disable_plaintext_auth = yes
auth_mechanisms = plain login
auth_username_format = %Lu
first_valid_uid = $uid
mail_location = maildir:$base/%n
passdb {
  driver = passwd-file
  args = $config/users
}
userdb {
  driver = static
  args = uid=$uid gid=$gid home=$base/%n
}
service imap-login {
  inet_listener imap {
    port = 0
  }
  inet_listener imaps {
    port = 993
    ssl = yes
  }
}
EOF
doveconf -n >/dev/null
cat > /etc/postfix/semel-boxes <<EOF
contact@$domain contact/
info@$domain info/
no-reply@$domain info/.Rejets/
postmaster@$domain info/
abuse@$domain info/
EOF
postmap /etc/postfix/semel-boxes
chmod 0644 /etc/postfix/semel-boxes{,.db}
rollback() {
  trap - ERR
  set +e
  systemctl disable --now dovecot
  cp -a "$config"/{main,master}.cf /etc/postfix/
  systemctl restart postfix
  fail "Réception arrêtée, vérifier le relais local et les sauvegardes"
}
trap rollback ERR
postconf -e "virtual_mailbox_domains = $domain" "virtual_mailbox_base = $base" \
  "virtual_uid_maps = static:$uid" "virtual_gid_maps = static:$gid" "virtual_minimum_uid = $uid" \
  'virtual_mailbox_maps = hash:/etc/postfix/semel-boxes' 'inet_interfaces = all' \
  "smtpd_tls_cert_file = $config/fullchain.pem" "smtpd_tls_key_file = $config/key.pem" \
  'smtpd_tls_security_level = may' 'smtpd_relay_restrictions = permit_mynetworks,reject_unauth_destination' \
  'smtpd_milters = inet:127.0.0.1:11332,inet:127.0.0.1:8891' \
  'non_smtpd_milters = inet:127.0.0.1:8891' 'milter_default_action = tempfail'
postfix check
systemctl unmask dovecot.service dovecot.socket
systemctl enable --now dovecot
systemctl restart postfix
systemctl is-active postfix@-
systemctl is-active dovecot
openssl s_client -connect 127.0.0.1:993 -servername "$host" -verify_hostname "$host" -verify_return_error -brief </dev/null
openssl s_client -connect 127.0.0.1:25 -starttls smtp -servername "$host" -verify_hostname "$host" -verify_return_error -brief </dev/null
install -m 0700 "$0" /usr/local/sbin/semel-inbound
echo '17 */8 * * * root /usr/local/sbin/semel-inbound cert' > /etc/cron.d/semel-inbound
chmod 0644 /etc/cron.d/semel-inbound
touch "$config/ready"
trap - ERR
echo "Configurer les deux mots de passe directement dans la console. MX inchangé."
