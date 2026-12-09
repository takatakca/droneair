# DRONE AIR — SMTP-only configuration

The sender uses SMTP over implicit TLS only. Configure the following as runtime-only secrets in the dedicated DRONE AIR Coolify application: SMTP_HOST, SMTP_PORT=465, SMTP_USER, SMTP_PASSWORD, SMTP_FROM. No values belong in Git, Drive or chat.

TLS certificate validation is mandatory, minimum TLS 1.2. Plaintext SMTP and opportunistic STARTTLS/port 587 are not supported. Resend and Gmail REST/OAuth transports are removed; there is no HTTP fallback.

Mission requests are stored before notification attempts. Missing configuration or SMTP errors return a failed result and do not roll back the stored mission. Email event rows retain truthful sent/failed status. Automatic retries are intentionally disabled because loss of the final DATA response is ambiguous and retrying could duplicate mail.

Matt must create/confirm the info@drone-air.ca sender mailbox and provide SMTP host, login and password directly in Coolify runtime secrets. No real send has been performed or authorized by this code change.
