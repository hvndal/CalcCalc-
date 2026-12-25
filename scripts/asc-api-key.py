#!/usr/bin/env python3
"""Writes a fastlane API key file from the ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 environment variables (CI only).
ASC_KEY_P8 may be the .p8 text (with real or escaped newlines) or that text in base64."""
import base64, json, os, re, sys

raw = os.environ.get('ASC_KEY_P8', '').strip().strip('\'"')
text = raw.replace('\\n', '\n').replace('\r', '')
if 'PRIVATE KEY' not in text:
    text = base64.b64decode(re.sub(r'\s+', '', text) + '===').decode('utf-8', 'ignore')
m = re.search(r'-----BEGIN (?:EC )?PRIVATE KEY-----(.*?)-----END (?:EC )?PRIVATE KEY-----', text, re.S)
if not m:
    sys.exit('could not read ASC_KEY_P8')
body = re.sub(r'\s+', '', m.group(1))
pem = '-----BEGIN PRIVATE KEY-----\n' + '\n'.join(body[i:i + 64] for i in range(0, len(body), 64)) + '\n-----END PRIVATE KEY-----\n'
with open(sys.argv[1], 'w') as f:
    json.dump({'key_id': os.environ['ASC_KEY_ID'], 'issuer_id': os.environ['ASC_ISSUER_ID'], 'key': pem, 'in_house': False}, f)
os.chmod(sys.argv[1], 0o600)
