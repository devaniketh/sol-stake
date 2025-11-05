import * as anchor from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";

export function getAnchorProgram(
  idl: anchor.Idl,
  programId: PublicKey,
  provider: anchor.AnchorProvider
) {
  // clean, modern, version-safe way
 return new (anchor.Program as any)(idl, programId, provider);
}
