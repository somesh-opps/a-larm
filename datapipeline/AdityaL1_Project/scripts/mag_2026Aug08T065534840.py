#!/usr/bin/env python3

"""
PRADAN Data Download Script

Prerequisites:
* Log in to PRADAN using your web browser.
* Select the required data products (Data order and indexes are meaningful only when same filters and sort order is applied [default are also good]. Indexes may get updated with more data released on PRADAN).
* Download the generated script for the current session.
* Run the script (do not logout the browser session).

Notes:
- Preserves the PRADAN directory structure.
- Resumes interrupted downloads.
- Skips files already downloaded. (Delete the file manually if you want to force re-download or run script in a new directory.)

Caution:
* Session download limits, request rate limits, and session timeouts
  are in effect.
* Excessive automated requests may result in temporary blocking.
* Use this script to simplify manual downloads, but do not overload
  the server.
"""

import requests
import threading
import time
from pathlib import Path
from urllib.parse import urlparse

# =====================================================

# CONFIGURATION

# =====================================================

MAX_RETRIES = 5
RETRY_WAIT_SECONDS = 30
CHUNK_SIZE_MB = 8

url_prefix = "https://pradan1.issdc.gov.in"

# =====================================================

# COOKIES

# =====================================================

cookie_string = "primefaces.download=null;FGTServer=03DE191863F4388C06A7AAAF7E0136FBD15060DF21FA637D82A675307CD5BF28BF8658CAFD950178C8994D;JSESSIONID=0231d8ab0b846b4cd8f981a8565c;FGTServer=03DE191863F4388C06A7AAAF7E0136FBD15060DF21FA637D82A675307CD5BF28BF8658CAFD950178C8994D;JSESSIONID=f9b2cfdb940c9007c622fbd84d8d;OAuth_Token_Request_State=41bf7e92-8512-4eca-bedd-257c93168f95;" 

headers = {
"Cookie": cookie_string
}

# =====================================================

# FILE LIST

# =====================================================

data_file_paths = ["/al1/protected/downloadData/mag/level2/2026/08/02/L2_AL1_MAG_20260802_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/08/01/L2_AL1_MAG_20260801_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/31/L2_AL1_MAG_20260731_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/30/L2_AL1_MAG_20260730_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/29/L2_AL1_MAG_20260729_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/28/L2_AL1_MAG_20260728_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/27/L2_AL1_MAG_20260727_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/26/L2_AL1_MAG_20260726_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/25/L2_AL1_MAG_20260725_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/24/L2_AL1_MAG_20260724_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/23/L2_AL1_MAG_20260723_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/22/L2_AL1_MAG_20260722_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/21/L2_AL1_MAG_20260721_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/20/L2_AL1_MAG_20260720_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/19/L2_AL1_MAG_20260719_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/18/L2_AL1_MAG_20260718_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/17/L2_AL1_MAG_20260717_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/16/L2_AL1_MAG_20260716_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/15/L2_AL1_MAG_20260715_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/14/L2_AL1_MAG_20260714_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/13/L2_AL1_MAG_20260713_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/12/L2_AL1_MAG_20260712_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/11/L2_AL1_MAG_20260711_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/10/L2_AL1_MAG_20260710_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/09/L2_AL1_MAG_20260709_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/08/L2_AL1_MAG_20260708_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/07/L2_AL1_MAG_20260707_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/06/L2_AL1_MAG_20260706_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/05/L2_AL1_MAG_20260705_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/04/L2_AL1_MAG_20260704_V00.nc?mag", "/al1/protected/downloadData/mag/level2/2026/07/03/L2_AL1_MAG_20260703_V00.nc?mag", ] 

# =====================================================

# BASE URL

# =====================================================

host_name = urlparse(url_prefix).netloc

# =====================================================

# DOWNLOAD ROOT

# Uses current working directory

# =====================================================

base_dir = Path.cwd()

# =====================================================

# SESSION

# =====================================================

session = requests.Session()

# =====================================================

# STARTUP BANNER

# =====================================================

print("\nPRADAN Bulk Download Utility")
print("-" * 50)
print(f"Download root    : {base_dir / host_name}")
print("Completed files  : skipped (Delete the file manually if you want to force re-download or run script in a new directory.)")
print("Partial files    : resumed")
print("Keep-alive       : enabled")
print("-" * 50)

# =====================================================

# KEEP ALIVE THREAD

# =====================================================


def keep_alive():
    keep_alive_url = (
        url_prefix +
        "/al1/protected/payload.xhtml"
    )

    for _ in range(144):  # 24 hours

        time.sleep(600)  # 10 minutes

        try:
            session.get(
                keep_alive_url,
                headers=headers,
                timeout=(30, 60)
            )

        except Exception as e:
            print(
                f"\n[KEEP-ALIVE ERROR] {e}"
            )

threading.Thread(
target=keep_alive,
daemon=True
).start()

# =====================================================

# DOWNLOAD LOOP

# =====================================================

download_count = 0

for file_index, file_path in enumerate(data_file_paths, start=1):

    url = url_prefix + file_path

    clean_path = file_path.split("?")[0]
    relative_path = clean_path.lstrip("/")

    final_file = (
        base_dir /
        host_name /
        relative_path
    )

    partial_file = Path(
        str(final_file) + ".part"
    )

    final_file.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    print("\n==================================================")
    print(f"File {file_index}/{len(data_file_paths)}")
    print(url)

    # -------------------------------------------------
    # Skip already completed downloads
    # -------------------------------------------------

    if final_file.exists():

        print(
        "Already downloaded. Skipping."
        )

        download_count += 1
        continue

    # -------------------------------------------------
    # Download with retries
    # -------------------------------------------------

    success = False

    for attempt in range(
        1,
        MAX_RETRIES + 1
    ):

        try:

            resume_from = 0

            request_headers = headers.copy()

            if partial_file.exists():

                resume_from = (
                    partial_file.stat().st_size
                )

                request_headers[
                    "Range"
                ] = (
                    f"bytes={resume_from}-"
                )

                print(
                    f"Resuming from "
                    f"{resume_from:,} bytes"
                )

            else:

                print(
                    "Starting fresh download"
                )

            with session.get(
                url,
                headers=request_headers,
                stream=True,
                timeout=(30, 600),
                allow_redirects=False
            ) as response:

                if response.status_code not in (
                    200,
                    206
                ):
                    raise RuntimeError(
                        f"HTTP "
                        f"{response.status_code}"
                    )

                mode = (
                    "ab"
                    if resume_from > 0
                    else "wb"
                )

                downloaded = resume_from

                with open(
                    partial_file,
                    mode
                ) as f:

                    for chunk in response.iter_content(
                        chunk_size=
                        CHUNK_SIZE_MB
                        * 1024
                        * 1024
                    ):

                        if not chunk:
                            continue

                        f.write(chunk)

                        downloaded += len(chunk)

                        print(
                            f"\rDownloaded: "
                            f"{downloaded/(1024**2):.3f} MB",
                            end="",
                            flush=True
                        )

            print()

            partial_file.rename(
                final_file
            )

            size_mb = (
                final_file.stat().st_size
                / (1024 ** 2)
            )

            print(
                f"Completed "
                f"({size_mb:.4f} MB)"
            )

            download_count += 1
            success = True

            break

        except Exception as e:

            print()
            print(
                f"Attempt "
                f"{attempt}/{MAX_RETRIES} "
                f"failed: {e}"
            )

            if attempt < MAX_RETRIES:

                print(
                    f"Retrying in "
                    f"{RETRY_WAIT_SECONDS} "
                    f"seconds..."
                )

                time.sleep(
                    RETRY_WAIT_SECONDS
                )

    if not success:

        print()
        print(
        "Error: Network failure, "
        "limits reached, or "
        "session expired."
        )

        print()
        print(
        f"Last file being "
        f"processed "
        f"({file_index}):"
        )

        print(clean_path)

        print()
        print("You may login again later to download script for the new session and resume downloads.")

        raise SystemExit(1)

# =====================================================

# COMPLETION SUMMARY

# =====================================================

print()
print(
f"Your downloads "
f"({download_count}) "
f"are complete."
)

print()
print(
"Downloaded files are "
"available under:"
)

print(base_dir / host_name)
