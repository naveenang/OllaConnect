import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AudioService {
  isRecording = signal(false);
  readonly supported =
    'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;

  private recognition: any = null;

  start(onTranscript: (text: string) => void, onEnd: () => void): void {
    if (!this.supported) return;
    const SR =
      (window as any).SpeechRecognition ??
      (window as any).webkitSpeechRecognition;
    this.recognition = new SR();
    this.recognition.lang = 'en-US';
    this.recognition.interimResults = false;
    this.recognition.continuous = false;

    this.recognition.onresult = (e: any) =>
      onTranscript(e.results[0][0].transcript as string);

    this.recognition.onend = () => {
      this.isRecording.set(false);
      onEnd();
    };
    this.recognition.onerror = () => {
      this.isRecording.set(false);
      onEnd();
    };

    this.recognition.start();
    this.isRecording.set(true);
  }

  stop(): void {
    this.recognition?.stop();
    this.isRecording.set(false);
  }
}
