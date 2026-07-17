window.SoundPicture = {
  muted: false,

  init() {
    const button = document.querySelector(".sound-button");
    if (!button) return;

    button.addEventListener("click", () => {
      this.muted = !this.muted;
      button.setAttribute("aria-pressed", String(!this.muted));
      button.textContent = this.muted ? "♩" : "♪";
      button.setAttribute("aria-label", this.muted ? "音を出す" : "音を消す");
      window.dispatchEvent(new CustomEvent("soundpicture:mutechange", {
        detail: { muted: this.muted }
      }));
    });
  }
};

window.addEventListener("DOMContentLoaded", () => window.SoundPicture.init());
