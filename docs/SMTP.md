# DRONE AIR — SMTP-only configuration

The sender uses SMTP over implicit TLS only. Configure the following as runtime-only secrets in the dedicated DRONE AIR Coolify application: SMTP_HOST, SMTP_PORT=465, SMTP_USER, SMTP_PASSWORD, SMTP_FROM. No values belong in Git, Drive or chat.

TLS certificate validation is mandatory, minimum TLS 1.2. Plaintext SMTP and opportunistic STARTTLS/port 587 are not supported. Resend and Gmail REST/OAuth transports are removed; there is no HTTP fallback.

SMTP replies are parsed as CRLF-delimited lines with the RFC 5321 512-octet line limit and a 100-line maximum per reply. Multiline responses must keep one response code throughout. Malformed, oversized and unbounded responses fail closed.

Mission requests are stored before notification attempts. Delivery results are distinct:
- sent: the SMTP server returned its final 250 acceptance response after DATA;
- failed: the server explicitly rejected the operation or the transport failed before DATA was submitted;
- unknown: DATA was submitted but the final acceptance response was lost or malformed.

Unknown is not equivalent to failed or not-sent. The caller must tell the user that delivery could not be confirmed. Automatic retries are disabled for unknown outcomes because the server may already have accepted the message and retrying could duplicate it. A QUIT failure after a final 250 does not undo the accepted delivery.

Matt must create/confirm the info@drone-air.ca sender mailbox and provide SMTP host, login and password directly in Coolify runtime secrets. No real send has been performed or authorized by this code change.
