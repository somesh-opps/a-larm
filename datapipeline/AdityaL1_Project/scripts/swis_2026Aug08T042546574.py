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

cookie_string = "FGTServer=03DE191863F4388C06A7AAAF7E0136FBD15060DF21FA637D82A675307CD5BF28BF8658CAFD950178C9994D;JSESSIONID=f81e7209c4f0001743d2f0ca8328;OAuth_Token_Request_State=ac7fc2b6-6b52-4004-a2b3-2c042724aa93;JSESSIONID=f9b2cfdb940c9007c622fbd84d8d;FGTServer=03DE191863F4388C06A7AAAF7E0136FBD15060DF21FA637D82A675307CD5BF28BF8658CAFD950178C9994D;" 

headers = {
"Cookie": cookie_string
}

# =====================================================

# FILE LIST

# =====================================================

data_file_paths = ["/al1/protected/downloadData/aspex/swis/level2/2026/08/UNP_9999/AL1_ASW91_L2_BLK_20260802_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/08/UNP_9999/AL1_ASW91_L2_BLK_20260801_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260731_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260730_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260729_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260728_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260727_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260726_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260725_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260724_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260723_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260722_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260721_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260720_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260719_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260718_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260716_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260715_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260714_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260713_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260712_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260711_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260710_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260709_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260708_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260707_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260706_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260705_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260704_UNP_9999_999999_V02.cdf?swis", "/al1/protected/downloadData/aspex/swis/level2/2026/07/UNP_9999/AL1_ASW91_L2_BLK_20260703_UNP_9999_999999_V02.cdf?swis", ] 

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
