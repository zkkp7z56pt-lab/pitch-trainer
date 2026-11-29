/** Invalidates a pending audio/microphone permission request when a mode stops. */
export class AudioAttempt{
  private generation=0;
  begin(){return ++this.generation}
  cancel(){this.generation++}
  isCurrent(attempt:number){return attempt===this.generation}
}
