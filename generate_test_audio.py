"""
Generate a two-speaker Hinglish customer support call audio for testing.
Agent speaks in Indian-English, Customer speaks in Hinglish (Hindi+English).
Outputs: test_call_hinglish.mp3
Run: python generate_test_audio.py
"""

from gtts import gTTS
import io

# Conversation: (speaker, text, language, tld)
# tld='co.in' gives Indian accent in gTTS
conversation = [
    ("AGENT",    "Hello, thank you for calling support. My name is Rahul. How can I help you today?",
     "en", "co.in"),

    ("CUSTOMER", "Haan bhai, main bahut frustrated hoon. Mera order 3 hafte se pending hai. Yeh kya chal raha hai?",
     "hi", "com"),

    ("AGENT",    "I am really sorry to hear that sir. Can you please share your order number so I can check right away?",
     "en", "co.in"),

    ("CUSTOMER", "Order number hai A-B-C-7-7-3-4. Maine pehle bhi call kiya tha but kuch nahi hua. Bahut bura experience hai.",
     "hi", "com"),

    ("AGENT",    "I can see your order here. I sincerely apologize, there was a processing delay on our end. This is completely our fault.",
     "en", "co.in"),

    ("CUSTOMER", "Toh ab kya hoga? Mujhe refund chahiye. Agar aaj nahi hua toh main bank se dispute karunga.",
     "hi", "com"),

    ("AGENT",    "Absolutely sir, I completely understand. I am processing your full refund of rupees 1499 right now. You will receive it within 24 hours.",
     "en", "co.in"),

    ("CUSTOMER", "Okay. But agar kal tak nahi aaya toh main social media pe bhi post karunga. Yeh acceptable nahi hai.",
     "hi", "com"),

    ("AGENT",    "That is completely fair sir. I have raised a priority ticket for you. Reference number is P-9-9-2-1. You will get a confirmation SMS within 10 minutes.",
     "en", "co.in"),

    ("CUSTOMER", "Theek hai. Kal tak dekhte hain. Lekin next time better service chahiye.",
     "hi", "com"),

    ("AGENT",    "Absolutely sir. Thank you for your patience. I apologize again for the inconvenience. Have a good day.",
     "en", "co.in"),
]

print("Generating two-speaker Hinglish conversation audio...")
audio_segments = []

for i, (speaker, text, lang, tld) in enumerate(conversation):
    print(f"  [{i+1}/{len(conversation)}] {speaker}: {text[:50]}...")
    tts = gTTS(text=text, lang=lang, tld=tld, slow=False)
    buf = io.BytesIO()
    tts.write_to_fp(buf)
    buf.seek(0)
    audio_segments.append(buf.read())

# Concatenate all MP3 segments into one file
output_file = "test_call_hinglish.mp3"
with open(output_file, "wb") as f:
    for segment in audio_segments:
        f.write(segment)

total_size = sum(len(s) for s in audio_segments)
print(f"\nDone! Saved: {output_file} ({total_size / 1024:.1f} KB)")
print(f"Speakers: {len([c for c in conversation if c[0] == 'AGENT'])} agent lines, "
      f"{len([c for c in conversation if c[0] == 'CUSTOMER'])} customer lines")
print("\nNow upload this file to: POST /api/v1/calls/{call_id}/upload-audio")
