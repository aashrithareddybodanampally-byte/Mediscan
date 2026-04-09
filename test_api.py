import requests
import sys

url = "http://localhost:8000/analyze"
file_path = "c:\\Users\\Aashritha Reddy\\OneDrive\\MediScan\\sample_doc.txt"

try:
    with open(file_path, "rb") as f:
        files = {"file": ("sample_doc.txt", f, "text/plain")}
        data = {"role": "researcher"}
        print(f"Sending request to {url}...")
        response = requests.post(url, files=files, data=data)
        
    print(f"Status Code: {response.status_code}")
    if response.status_code == 200:
        print("Success! Response text preview:")
        print(response.text[:500])
    else:
        print("Error!")
        print(response.text)
        sys.exit(1)
except Exception as e:
    print(f"Failed to connect: {e}")
    sys.exit(1)
