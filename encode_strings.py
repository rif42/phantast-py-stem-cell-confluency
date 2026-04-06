"""
Encode Strings Utility for Killswitch Configuration

Run this script to generate obfuscated versions of your server URL
and HMAC secret. Then copy the output values into killswitch.py.

Usage:
    python encode_strings.py

    Or with arguments:
    python encode_strings.py --url "https://your-worker.workers.dev" --secret "your-hmac-secret"

The script will output the obfuscated values ready to paste into killswitch.py.
"""

import argparse
import sys
import os

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from src.services.killswitch_obfuscation import (
    encode_for_source,
    deobfuscate_string,
    generate_key,
)


def main():
    parser = argparse.ArgumentParser(
        description="Encode strings for killswitch configuration"
    )
    parser.add_argument(
        "--url",
        help="Server URL to obfuscate (e.g. https://phantast-check.phantast-check.workers.dev)",
    )
    parser.add_argument("--secret", help="HMAC secret to obfuscate")
    args = parser.parse_args()

    url = args.url or input("Enter server URL: ").strip()
    secret = args.secret or input("Enter HMAC secret: ").strip()

    if not url or not secret:
        print("ERROR: Both URL and secret are required.")
        sys.exit(1)

    obfuscated_url = encode_for_source(url)
    obfuscated_secret = encode_for_source(secret)

    # Verify round-trip
    key = generate_key()
    decoded_url = deobfuscate_string(obfuscated_url, key)
    decoded_secret = deobfuscate_string(obfuscated_secret, key)

    assert decoded_url == url, f"URL round-trip failed: {decoded_url} != {url}"
    assert decoded_secret == secret, (
        f"Secret round-trip failed: {decoded_secret} != {secret}"
    )

    print("\n" + "=" * 60)
    print("COPY THESE VALUES INTO src/services/killswitch.py:")
    print("=" * 60)
    print()
    print(f'_OBFUSCATED_URL = "{obfuscated_url}"')
    print(f'_OBFUSCATED_HMAC_SECRET = "{obfuscated_secret}"')
    print()
    print("=" * 60)
    print("VERIFICATION:")
    print("=" * 60)
    print(f"  URL decoded:     {decoded_url}")
    print(f"  Secret decoded:  {decoded_secret}")
    print(f"  Round-trip OK:   True")
    print()


if __name__ == "__main__":
    main()
