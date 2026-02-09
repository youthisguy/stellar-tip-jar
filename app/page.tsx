"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { stellar } from "./lib/stellar";
import { QRCodeSVG } from "qrcode.react";
import { useWallet } from "./contexts/WalletContext";
import { Wallet } from "lucide-react";

export default function Home() {
  const { address: connectedAddress } = useWallet();
  const searchParams = useSearchParams();

  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [balance, setBalance] = useState("0");
  const [txStatus, setTxStatus] = useState<{
    type: "success" | "error";
    msg: string;
    hash?: string;
    explorerUrl?: string;
  } | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const addrFromUrl = searchParams.get("address");
    if (addrFromUrl) setRecipient(addrFromUrl.trim());
  }, [searchParams]);

  useEffect(() => {
    if (!connectedAddress) return;
    const load = async () => {
      try {
        const { xlm } = await stellar.getBalance(connectedAddress);
        setBalance(xlm);
      } catch {}
    };
    load();
    const iv = setInterval(load, 30000);
    return () => clearInterval(iv);
  }, [connectedAddress]);

  const handlePreset = (value: number) => {
    setAmount((prev) => {
      const num = parseFloat(prev) || 0;
      return (num + value).toFixed(2);
    });
  };

  const handleSend = async () => {
    if (!connectedAddress) {
      setTxStatus({ type: "error", msg: "Wallet not connected" });
      return;
    }
    if (!recipient.startsWith("G") || recipient.length !== 56) {
      setTxStatus({ type: "error", msg: "Invalid Stellar address" });
      return;
    }
    const amtNum = parseFloat(amount);
    if (isNaN(amtNum) || amtNum <= 0) {
      setTxStatus({ type: "error", msg: "Enter a valid amount > 0" });
      return;
    }

    setSending(true);
    setTxStatus(null);

    try {
      const result = await stellar.sendPayment({
        from: connectedAddress,
        to: recipient,
        amount: amtNum.toFixed(7),
        memo: memo.trim() || undefined,
      });

      if (result.success) {
        const explorerUrl = stellar.getExplorerLink(result.hash, "tx");
        setTxStatus({
          type: "success",
          msg: `Sent ${amtNum} XLM!`,
          hash: result.hash,
          explorerUrl,
        });
        const { xlm } = await stellar.getBalance(connectedAddress);
        setBalance(xlm);
      } else {
        throw new Error("Transaction failed");
      }
    } catch (err: any) {
      setTxStatus({ type: "error", msg: err.message || "Failed to send tip" });
    } finally {
      setSending(false);
    }
  };

  const qrValue = recipient
    ? `stellar:${recipient}${
        amount ? `?amount=${parseFloat(amount).toFixed(7)}` : ""
      }`
    : "";

  return (
    <div className="max-w-4xl mx-auto">
      {connectedAddress ? (
        <div className="bg-[#212121] rounded-xl p-8">
          <p className="text-xl mb-6">
            Connected:{" "}
            <span className="font-mono text-[#939393]">
              {stellar.formatAddress(connectedAddress)}
            </span>
          </p>
          <p className="text-3xl font-bold mb-8">
            Bal: <span className="text-[#939393]">{balance} XLM</span>
          </p>

          <div className="space-y-8">
            <div>
              <label className="block text-gray-400 text-sm mb-2">
                Tip Recipient Address
              </label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value.trim())}
                placeholder="G..."
                className="w-full bg-[#2a2a2a] border border-[#444] rounded-lg px-4 py-3 text-white font-mono focus:outline-none focus:border-[#666] placeholder-gray-600"
              />

              {recipient && (
                <div className="mt-6 flex flex-col items-center">
                  <p className="text-gray-400 text-sm mb-3">QR Code</p>
                  <div className="bg-white p-5 rounded-xl shadow-lg">
                    <QRCodeSVG
                      value={qrValue}
                      size={220}
                      level="H"
                      bgColor="#ffffff"
                      fgColor="#000000"
                      marginSize={4}
                    />
                 
                  </div>
                  <a
                    href={stellar.getExplorerLink(recipient, "account")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 text-blue-400 hover:text-blue-300 text-sm underline"
                  >
                    View recipient on Stellar Expert →
                  </a>
                </div>
              )}
            </div>

            <div>
              <label className="block text-gray-400 text-sm mb-2">
                Amount (XLM)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                min="0"
                step="0.01"
                className="w-full bg-[#2a2a2a] border border-[#444] rounded-lg px-4 py-3 text-white text-xl focus:outline-none focus:border-[#666] placeholder-gray-600"
              />

              <div className="grid grid-cols-4 gap-3 mt-5">
                {[1, 5, 10, 25].map((val) => (
                  <button
                    key={val}
                    onClick={() => handlePreset(val)}
                    className="group relative overflow-hidden bg-gradient-to-br from-cyan-600 to-blue-700 hover:from-cyan-500 hover:to-blue-600 text-white py-4 rounded-xl text-lg font-bold transition-all duration-300 shadow-[0_0_15px_rgba(8,145,178,0.2)] hover:shadow-[0_0_25px_rgba(8,145,178,0.4)] active:scale-95 border border-white/20"
                  >
                    <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="relative z-10 flex items-center justify-center gap-1">
                      <span className="text-base uppercase tracking-wider opacity-80 font-extrabold">
                        +
                      </span>
                      {val}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-gray-400 text-sm mb-2">
                Memo (optional – max 28 characters)
              </label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value.slice(0, 28))}
                placeholder=""
                maxLength={28}
                className="w-full bg-[#2a2a2a] border border-[#444] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#666] placeholder-gray-600"
              />
              <p className="text-xs text-gray-500 mt-1">{memo.length}/28</p>
            </div>

            <button
              onClick={handleSend}
              disabled={
                sending || !recipient || !amount || parseFloat(amount) <= 0
              }
              className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white font-bold py-5 px-6 rounded-xl text-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl active:scale-[0.98]"
            >
              {sending ? "Sending..." : "Send Tip"}
            </button>

            {txStatus && (
              <div
                className={`mt-4 p-4 rounded-lg text-center ${
                  txStatus.type === "success"
                    ? "bg-green-900/40 border border-green-700 text-green-300"
                    : "bg-red-900/40 border border-red-700 text-red-300"
                }`}
              >
                {txStatus.type === "success" && txStatus.explorerUrl ? (
                  <a
                    href={txStatus.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-green-200 hover:text-green-100 underline font-medium"
                  >
                    {txStatus.msg} View on Stellar Expert →
                  </a>
                ) : (
                  txStatus.msg
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center animate-fade-in">
    <div className="mb-8 p-5 bg-gray-800/60 rounded-2xl border border-cyan-500/20 shadow-lg">
      <Wallet className="h-16 w-16 text-cyan-400" strokeWidth={1.5} />
    </div>

    <h2 className="text-3xl font-bold text-white mb-4">
      Ready to Start Tipping?
    </h2>

    <p className="text-lg text-gray-300 max-w-md mb-8 leading-relaxed">
      Connect your Stellar wallet
      <br />
    </p>
  </div>
      )}
    </div>
  );
}
