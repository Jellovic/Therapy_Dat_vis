import whisper
import os
import torch
print(torch.cuda.is_available())
#load medium model
model = whisper.load_model("medium")

#process audio files
audio_folder = "audio"
transcript_folder = "transcripts"

#get all the audio files
audio_files = [f for f in os.listdir(audio_folder) if f.endswith(('.mp3', '.wav', '.m4a', '.mp4'))]

for audio_file in audio_files:
    print(f"Processing: {audio_file}")
    
    #transcribe
    result = model.transcribe(
        os.path.join(audio_folder, audio_file),
        language="he"
    )

    #save
    output_file = os.path.join(transcript_folder, f"{audio_file}.txt")
    with open(output_file, "w", encoding="utf-8") as f:
        f.write(result["text"])
    
    print(f"Saved transcript to: {output_file}")
