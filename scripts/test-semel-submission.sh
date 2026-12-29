#!/usr/bin/env bash
# Run only in the disposable Ubuntu test container, network disabled.
set -euo pipefail
[[ -f /.dockerenv && ! -d /etc/semel-inbound && ! -e /sys/class/net/eth0 ]] || exit 2
mkdir -m 710 /etc/semel-inbound
chgrp dovecot /etc/semel-inbound
touch /etc/semel-inbound/ready
export SSL_CERT_FILE=/etc/semel-inbound/fullchain.pem
openssl req -x509 -newkey rsa:2048 -nodes -subj '/CN=mail.semelsavunma.com.tr' -addext 'subjectAltName=DNS:mail.semelsavunma.com.tr' -days 5 -keyout /etc/semel-inbound/key.pem -out "$SSL_CERT_FILE" 2>/dev/null
password=$(openssl rand -hex 20)
printf 'info@semelsavunma.com.tr:{PLAIN}%s\n' "$password" > /etc/semel-inbound/users
chown root:dovecot /etc/semel-inbound/users
chmod 640 /etc/semel-inbound/users
cat >/etc/dovecot/dovecot.conf <<'EOF'
protocols = imap
listen = 0.0.0.0
ssl = required
ssl_min_protocol = TLSv1.2
ssl_cert = </etc/semel-inbound/fullchain.pem
ssl_key = </etc/semel-inbound/key.pem
disable_plaintext_auth = yes
auth_mechanisms = plain login
auth_username_format = %Lu
passdb {
  driver = passwd-file
  args = /etc/semel-inbound/users
}
userdb {
  driver = static
  args = uid=65534 gid=65534 home=/tmp/%n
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
postconf -e "myhostname = mail.semelsavunma.com.tr" "inet_interfaces = all" "inet_protocols = ipv4" "smtpd_tls_cert_file = $SSL_CERT_FILE" "smtpd_tls_key_file = /etc/semel-inbound/key.pem"
postconf -e "maillog_file = /dev/stdout"
postconf -M 'smtp/inet=smtp inet n - n - - smtpd'
dovecot
postfix start
sleep 2
bash /tmp/install.sh
bash /tmp/install.sh
export password
python3 - <<'PY'
import smtplib,ssl,os
class Local(smtplib.SMTP_SSL):
    def _get_socket(self,host,port,timeout):
        self._host='mail.semelsavunma.com.tr'
        return super()._get_socket(host,port,timeout)
with Local("127.0.0.1",465,context=ssl.create_default_context(),timeout=8) as s:
    email="info@semelsavunma.com.tr"
    s.login(email,os.environ['password'])
    assert s.mail(email)[0]==250
    status=s.rcpt('test@example.invalid')
    assert status[0]==250,status
    s.rset()
    s.mail('contact@semelsavunma.com.tr')
    status=s.rcpt('test@example.invalid')
    assert 500<=status[0]<=599,status
print('PASS authenticated own sender, rejected other sender, no message sent')
PY
