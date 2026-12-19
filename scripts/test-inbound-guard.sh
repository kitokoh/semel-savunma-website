#!/usr/bin/env bash
# Exercise only the Postfix preflight, never the installer.
set -eu
cd "$(dirname "$0")"
guard=$(sed -n '/^virtual_config=/p; /^\[\[ -z \$virtual_config /p' semel-inbound.sh)
[[ $(grep -c . <<< "$guard") == 2 ]]
for mode in empty domains maps unreadable; do
  result=0
  bash -eu -c '
    mode=$1
    fail() { exit 17; }
    postconf() {
      [[ "$*" == "-hx virtual_mailbox_domains virtual_mailbox_maps" ]] || return 2
      case "$mode" in
        empty) printf "\n\n" ;;
        domains) printf "example.org\n\n" ;;
        maps) printf "\nhash:/etc/postfix/boxes\n" ;;
        unreadable) return 1 ;;
      esac
    }
  '"$guard" bash "$mode" || result=$?
  expected=17
  if [[ $mode == empty ]]; then expected=0; fi
  [[ $result == "$expected" ]] || { echo "FAIL $mode ($result)"; exit 1; }
  echo "PASS $mode"
done
