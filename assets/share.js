// A visitor can invite their partner to a fresh test. Do not include the page
// URL, attribution parameters, listening answers or a result in the invitation.
export function setupShare(root) {
  const button = root.querySelector("[data-share-button]");
  const link = root.querySelector("[data-share-link]");
  const status = root.querySelector("[data-share-status]");
  if (!button || !link || !status) return;
  const invite = button.hasAttribute("data-invite");
  const share = {
    title: "Couples Alarm",
    text: invite
      ? "Can we try this together tonight? It takes two minutes on one phone."
      : "Different wake times? Let's try the listening check together.",
    url: invite ? "https://couplesalarm.com/compatibility/" : "https://couplesalarm.com/"
  };
  button.hidden = false;
  button.addEventListener("click", async () => {
    status.textContent = "";
    if (invite) link.hidden = true;
    if (typeof navigator.share === "function") {
      try { await navigator.share(share); return; }
      catch (error) { if (error?.name === "AbortError") return; }
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(share.url);
      status.textContent = "Link copied. Send it to your partner when you’re ready.";
    } catch {
      link.hidden = false;
      link.focus();
      if (invite) {
        const selection = window.getSelection();
        selection?.selectAllChildren(link);
      } else {
        link.select();
      }
      status.textContent = "Select and copy the link, then send it to your partner.";
    }
  });
}

setupShare(document);
