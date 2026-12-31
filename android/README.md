# DULEARN Studio — Android TWA

This directory contains the Android Trusted Web Activity (TWA) setup notes.
The web editor remains the source of truth; this Android wrapper must not
change editor behavior or the existing PWA service worker.

## Fixed app identity

- Display name: DULEARN Studio
- Package ID: in.dulearn.studio
- Production origin: https://studio.rojgardwaar.in
- Web manifest: https://studio.rojgardwaar.in/manifest.webmanifest
- TWA start URL: /
- TWA scope: https://studio.rojgardwaar.in/

## Important pre-build gate

Do not run Bubblewrap initialization until the DULEARN-branded web manifest
and PNG launcher icons have been published to the production subdomain.
At the time this note was added, the live manifest still identified the app
as EDU Creator Studio. The current DULEARN branding work is still in a draft
pull request, so the production site must not be assumed to be ready.

## Generate the Android project

Use Node.js LTS and install Bubblewrap:

```bash
npm install -g @bubblewrap/cli
```

After the DULEARN web manifest is live, run:

```bash
mkdir dulearn-twa
cd dulearn-twa
bubblewrap init --manifest=https://studio.rojgardwaar.in/manifest.webmanifest
```

In the Bubblewrap prompts, confirm:

- Application name: DULEARN Studio
- Application ID: in.dulearn.studio
- Launcher short name: DULEARN
- Start URL: /
- Host: studio.rojgardwaar.in
- Minimum SDK: Bubblewrap's supported default unless device requirements demand otherwise.

Then build:

```bash
bubblewrap build
```

Bubblewrap produces an Android App Bundle (.aab) for Play Console and a
signed APK for device testing. Test the APK on a real Android device before
Play Console upload.

## Digital Asset Links

After the final signing key is selected, obtain its SHA-256 certificate
fingerprint. Publish `/.well-known/assetlinks.json` on
`https://studio.rojgardwaar.in` with:

- relation: `delegate_permission/common.handle_all_urls`
- namespace: `android_app`
- package_name: `in.dulearn.studio`
- sha256_cert_fingerprints: the exact SHA-256 fingerprint for the app signing
  certificate used by Google Play.

If Play App Signing is enabled, use the **App signing key certificate**
fingerprint shown in Play Console for the production Digital Asset Links
entry. A local upload-key fingerprint alone may not verify the installed
Play Store app.

Never commit a keystore, key password, Play service-account JSON, or other
signing secret to this repository. Keep the keystore backed up securely.

## Release gates

- Confirm the DULEARN-branded PWA is live at the production origin.
- Validate the PWA with Bubblewrap.
- Build and install the APK; verify fullscreen TWA (no browser toolbar).
- Verify project import/export, drawing, PNG export, and 16:9, 9:16, 1:1
  layouts on Android.
- Verify Digital Asset Links using the Play app-signing certificate.
- Complete Play Console testing, Data safety, privacy policy, and store listing.

No production deployment, merge, or Play Store release is authorized by this
scaffold.
