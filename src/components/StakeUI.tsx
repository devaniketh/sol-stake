"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Connection, PublicKey } from "@solana/web3.js";
import { AnchorProvider, BN, Idl } from "@coral-xyz/anchor";
import { useWallet } from "@solana/wallet-adapter-react";
import idl from "../idl/taking_program.json";
import { getAnchorProgram } from "../lib/anchorClient";

const TOKEN_DECIMALS = Number(process.env.NEXT_PUBLIC_TOKEN_DECIMALS ?? 9);
const RPC_ENDPOINT =
  process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
const PROGRAM_ID = new PublicKey(process.env.NEXT_PUBLIC_PROGRAM_ID!);

export default function StakeUI() {
  const { publicKey, connected, signTransaction, signAllTransactions } = useWallet();
  const [amount, setAmount] = useState("");
  const [duration, setDuration] = useState("30");
  const [stakeAccounts, setStakeAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const connection = useMemo(() => new Connection(RPC_ENDPOINT, "confirmed"), []);

  const provider = useMemo(() => {
    if (!connected || !publicKey) return null;
    // @ts-ignore
    return new AnchorProvider(connection, { publicKey, signTransaction, signAllTransactions }, {});
  }, [connected, publicKey, signTransaction, signAllTransactions, connection]);

  const program = useMemo(() => {
    if (!provider) return null;
    return getAnchorProgram(idl as Idl, PROGRAM_ID, provider);
  }, [provider]);

  // fetch stake accounts owned by connected wallet
  const fetchStakeAccounts = useCallback(async () => {
    if (!program || !publicKey) return;
    try {
      const accounts = await (program.account as any).stake.all([
        {
          memcmp: {
            offset: 8,
            bytes: publicKey.toBase58(),
          },
        },
      ]);
      setStakeAccounts(accounts);
    } catch (err) {
      console.error("Error fetching stake accounts:", err);
    }
  }, [program, publicKey]);

  useEffect(() => {
    if (connected) fetchStakeAccounts();
  }, [connected, fetchStakeAccounts]);

  // handle staking call
  const handleStake = async () => {
    if (!program || !publicKey) return;
    try {
      setLoading(true);

      const amountBN = new BN(Number(amount) * 10 ** TOKEN_DECIMALS);
      const stakeId = Math.floor(Math.random() * 1_000_000);

      const [globalPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("global")],
        PROGRAM_ID
      );

      const [stakePda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("stake"),
          publicKey.toBuffer(),
          new BN(stakeId).toArrayLike(Buffer, "le", 8),
        ],
        PROGRAM_ID
      );

      const tx = await (program.methods as any)
        .stakeToken(new BN(stakeId), amountBN, { durationOne: {} })
        .accounts({
          user: publicKey,
          global: globalPda,
          stake: stakePda,
          tokenMint: new PublicKey("Cx97mtHU9hKb3XWeKcDPHgLyEB8vguoNxEsnyGUmm4G9"),
          systemProgram: new PublicKey("11111111111111111111111111111111"),
        })
        .rpc();

      console.log("✅ Staked successfully:", tx);
      await fetchStakeAccounts();
      setAmount("");
    } catch (err) {
      console.error("❌ Stake error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-md border p-6 rounded-lg shadow">
      <h2 className="text-lg font-semibold">Stake Tokens</h2>

      <input
        type="number"
        placeholder="Enter token amount"
        className="border p-2 rounded"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />

      <select
        className="border p-2 rounded"
        value={duration}
        onChange={(e) => setDuration(e.target.value)}
      >
        <option value="7">7 days</option>
        <option value="30">30 days</option>
        <option value="90">90 days</option>
      </select>

      <button
        onClick={handleStake}
        disabled={!connected || loading || !amount}
        className="border rounded-lg p-2 hover:bg-gray-100 disabled:opacity-50"
      >
        {loading ? "Staking..." : "Confirm Stake"}
      </button>

      <div className="mt-4">
        <h3 className="font-semibold">Your Stake Accounts</h3>
        {!connected && (
          <p className="text-sm text-gray-500">Connect wallet to view accounts.</p>
        )}
        {connected && stakeAccounts.length === 0 && (
          <p className="text-sm">No stake accounts found.</p>
        )}
        {stakeAccounts.map((acc, i) => (
          <div
            key={i}
            className="p-2 border rounded mt-2 text-xs bg-gray-50 overflow-auto"
          >
            <pre>{JSON.stringify(acc.account, null, 2)}</pre>
          </div>
        ))}
      </div>
    </div>
  );
}
