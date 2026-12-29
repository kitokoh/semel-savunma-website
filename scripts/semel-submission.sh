#!/usr/bin/env bash
# Existing Semel / Ubuntu 24.04 installation only. No passwords, no outgoing mail.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
domain=semelsavunma.com.tr
host=mail.$domain
cf=/etc/postfix/master.cf
dc=/etc/dovecot/dovecot.conf
owners=/etc/postfix/semel-submission-owners
auth=/var/spool/postfix/private/semel-submission
begin='# BEGIN SEMEL AUTHENTICATED 465 V1'
end='# END SEMEL AUTHENTICATED 465 V1'
die(){ printf 'STOP: %s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die "Root access required"
exec 9>/run/semel-submission.lock
flock -n 9 || die 'Another operator is working on submission'
[[ -f /etc/semel-inbound/ready && -f /etc/semel-inbound/users ]] || die 'Verified Semel IMAP installation required'
[[ $(postconf -h myhostname) == "$host" && $(postconf -h inet_interfaces) == all ]] || die 'Wrong host or SMTP binding'
[[ $(postconf -h smtpd_sasl_auth_enable) == no ]] || die 'Unexpected global AUTH on SMTP'
[[ $(postconf -h smtpd_tls_cert_file) == /etc/semel-inbound/fullchain.pem ]] || die 'Verify certificate path'
openssl x509 -in /etc/semel-inbound/fullchain.pem -noout -checkhost "$host" -checkend 86400 >/dev/null
[[ $(dovecot --version) == 2.3.* ]] || die 'Requires Dovecot 2.3'
postconf -a | grep -Fxq dovecot || die 'Dovecot SASL unavailable'
for f in "$cf" "$dc" /etc/semel-inbound/users; do
  [[ -f $f && ! -L $f && $(stat -c '%u' "$f") == 0 ]] || die "Check ownership of $f"
done
grep -Fq '/etc/semel-inbound/users' "$dc" || die 'Review IMAP user database first'
doveconf -n >/dev/null
postfix check
postfix status
doveadm service status auth >/dev/null
# Do not read any password into shell variables. Only provision existing accounts.
mapfile -t users < <(cut -d: -f1 /etc/semel-inbound/users | grep -E '^(info|contact)@semelsavunma\.com\.tr$' | sort -u)
(( ${#users[@]} )) || die 'No known IMAP mailbox provisioned'
verify(){
  python3 - "$host" <<'PY'
import imaplib, smtplib, ssl, sys, socket
host=sys.argv[1]
ctx=ssl.create_default_context()
ctx.minimum_version=ssl.TLSVersion.TLSv1_2
def local_tls(port):
    return ctx.wrap_socket(socket.create_connection(("127.0.0.1", port),timeout=6),server_hostname=host)
with local_tls(993) as imap:
    if not imap.recv(2048).startswith(b"* OK"):
        raise RuntimeError("IMAP greeting missing")
with smtplib.SMTP(timeout=8) as smtp:
    smtp._host=host
    smtp.sock=local_tls(465)
    if smtp.getreply()[0]!=220 or smtp.ehlo("localhost")[0]!=250:
        raise RuntimeError("No TLS SMTP greeting")
    if not ({"PLAIN","LOGIN"} & set(smtp.esmtp_features.get("auth","").upper().split())):
        raise RuntimeError("No authentication mechanism")
    # Stop at the envelope, never transmit a message.
    code=smtp.mail("info@semelsavunma.com.tr")[0]
    if code==250:
        code=smtp.rcpt("qa@example.invalid")[0]
    if not 500<=code<=599:
        raise RuntimeError("Anonymous mail was not rejected")
with smtplib.SMTP("127.0.0.1",25,timeout=6) as inbound:
    if inbound.ehlo("localhost")[0]!=250 or inbound.has_extn("auth"):
        raise RuntimeError("Unexpected change on port 25")
print("OK: IMAP 993, SMTP 465 TLS + AUTH, anonymous submission rejected, port 25 unchanged")
PY
}
reload_mail(){
  doveadm reload || return 1
  for i in {1..15}; do [[ -S $auth ]] && break; sleep 1; done
  [[ -S $auth ]] || return 1
  postfix reload || return 1
  sleep 2
}
if grep -Fxq "$begin" "$cf" || grep -Fxq "$begin" "$dc"; then
  for f in "$cf" "$dc"; do
    grep -Fxq "$begin" "$f" && grep -Fxq "$end" "$f" || die 'Incomplete previous configuration'
  done
  [[ -s $owners.db ]] || die 'No sender login map'
  verify
  echo 'Already installed. No changes.'
  exit 0
fi
if postconf -M | grep -Eq '^(465|smtps|submissions)[[:space:]]+inet'; then die 'Existing submission service, review first'; fi
[[ ! -e $owners && ! -e $owners.db && ! -e $auth ]] || die 'Existing mail configuration, review first'
python3 - <<'PY'
import socket
with socket.socket() as s: s.bind(("0.0.0.0",465))
PY
backup=$(mktemp -d /etc/semel-inbound/submission-backup.XXXXXXXX)
cp -p "$cf" "$backup/master.cf"
cp -p "$dc" "$backup/dovecot.conf"
echo "Mail settings backup: $backup"
ufw_added=no
rollback(){
  trap - EXIT INT TERM HUP
  set +e
  if [[ $ufw_added == yes ]]; then ufw --force delete allow proto tcp from 0.0.0.0/0 to any port 465; fi
  cp -p "$backup/master.cf" "$cf"
  cp -p "$backup/dovecot.conf" "$dc"
  postfix reload
  doveadm reload
  rm -f -- "$owners" "$owners.db"
  echo 'Activation failed. Previous configuration restored, check mail services.' >&2
  exit 1
}
trap rollback EXIT
trap 'exit 1' INT TERM HUP
for u in "${users[@]}"; do printf '%s %s\n' "$u" "$u"; done > "$owners"
postmap "hash:$owners"
chown root:postfix "$owners" "$owners.db"
chmod 0640 "$owners" "$owners.db"
for u in "${users[@]}"; do [[ $(postmap -q "$u" "hash:$owners") == "$u" ]]; done
cat >>"$dc" <<EOF

$begin
service auth {
  unix_listener $auth {
    mode = 0660
    user = postfix
    group = postfix
  }
}
$end
EOF
cat >>"$cf" <<EOF

$begin
465 inet n - n - 20 smtpd
  -o syslog_name=postfix/semel-submissions
  -o smtpd_tls_wrappermode=yes
  -o smtpd_tls_security_level=encrypt
  -o smtpd_tls_mandatory_protocols=>=TLSv1.2
  -o smtpd_tls_auth_only=yes
  -o smtpd_sasl_auth_enable=yes
  -o smtpd_sasl_type=dovecot
  -o smtpd_sasl_path=private/semel-submission
  -o smtpd_sasl_security_options=noanonymous
  -o smtpd_sender_login_maps=hash:$owners
  -o smtpd_sender_restrictions=reject_authenticated_sender_login_mismatch
  -o smtpd_relay_restrictions=permit_sasl_authenticated,reject
  -o smtpd_recipient_restrictions=permit_sasl_authenticated,reject
  -o smtpd_client_auth_rate_limit=15
  -o smtpd_client_message_rate_limit=40
  -o smtpd_client_connection_count_limit=10
  -o smtpd_helo_required=yes
  -o milter_macro_daemon_name=ORIGINATING
$end
EOF
doveconf -n >/dev/null
postfix check
postconf -M 465/inet >/dev/null
reload_mail
verify
if command -v ufw >/dev/null; then
  status=$(LC_ALL=C ufw status)
  if grep -q '^Status: active' <<<"$status"; then
    if grep -Eq '(^|[[:space:]])465(/tcp)?[[:space:]].*(DENY|REJECT)' <<<"$status"; then die 'Existing explicit firewall block'; fi
    if ! grep -Eq '^465(/tcp)?[[:space:]]+ALLOW[[:space:]]+Anywhere' <<<"$status"; then
      ufw allow proto tcp from 0.0.0.0/0 to any port 465 comment 'Semel authenticated submission'
      ufw_added=yes
    fi
  fi
fi
trap - EXIT INT TERM HUP
printf 'SMTP READY: %s 465 SSL/TLS, IMAP 993 SSL/TLS. Account: %s\n' "$host" "${users[*]}"
