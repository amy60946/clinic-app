"""AAB'yi Google Play'e TASLAK olarak yükler (Play Developer API). Yayına almaz: taslak Play Console'da elle gönderilir
(canlıya alma elle, kullanıcı kararı 2 Kasım 2026).
Kullanım: python3 play_upload.py <hizmet-hesabı.json> <paket adı> <aab> <kanal: internal|alpha|beta>
"""
import sys

from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload


def main() -> None:
    key, package, aab, track = sys.argv[1:5]
    creds = service_account.Credentials.from_service_account_file(
        key, scopes=["https://www.googleapis.com/auth/androidpublisher"])
    api = build("androidpublisher", "v3", credentials=creds, cache_discovery=False)
    edits = api.edits()
    edit_id = edits.insert(packageName=package, body={}).execute()["id"]
    media = MediaFileUpload(aab, mimetype="application/octet-stream", resumable=True)
    version = edits.bundles().upload(packageName=package, editId=edit_id, media_body=media).execute()["versionCode"]
    edits.tracks().update(packageName=package, editId=edit_id, track=track, body={
        "track": track,
        "releases": [{"versionCodes": [str(version)], "status": "draft"}],
    }).execute()
    edits.commit(packageName=package, editId=edit_id).execute()
    print(f"Yüklendi: {package} versionCode {version} → {track} (taslak)")


if __name__ == "__main__":
    main()
