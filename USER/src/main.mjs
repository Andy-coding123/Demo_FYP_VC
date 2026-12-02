import { Topic1 } from "./topic1.mjs";
import { Wallet } from "./topic2.mjs";

const applyView = document.getElementById("apply-view");
const walletView = document.getElementById("wallet-view");
const applyTab = document.getElementById("apply-tab");
const walletTab = document.getElementById("wallet-tab");
const loadWallet = Wallet();

function showApply() {
    applyView.hidden = false;
    walletView.hidden = true;
    applyTab.setAttribute("aria-current", "page");
    walletTab.removeAttribute("aria-current");
    applyTab.focus();
}

function showWallet(id) {
    applyView.hidden = true;
    walletView.hidden = false;
    applyTab.removeAttribute("aria-current");
    walletTab.setAttribute("aria-current", "page");
    walletTab.focus();
    loadWallet(id);
}

Topic1(showWallet, id => {
    if (!walletView.hidden) loadWallet(id);
});

applyTab.addEventListener("click", showApply);
walletTab.addEventListener("click", () => showWallet());
document.getElementById("empty-apply").addEventListener("click", showApply);
