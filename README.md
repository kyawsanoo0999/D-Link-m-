# DLink M920 Manager

Android app for D-Link DWR-M920 HW A1 at 192.168.0.1.

- M920 login endpoint: `/boafrm/formLoginSetup`
- Read-only modem commands: `AT+QNWINFO`, `AT+CSQ`, `AT+QENG=servingcell`
- Manual refresh only; no timed polling.
- Blue/white Huawei Manager-inspired dashboard; no battery widget.

Connect the phone to the router Wi-Fi before login. Validate login/session and AT output on the target firmware before relying on the values. This initial version does not send modem configuration or band-lock write commands.

Build with JDK 17 and Gradle 8.9, or run the `Build DLink M920 APK` GitHub Actions workflow.