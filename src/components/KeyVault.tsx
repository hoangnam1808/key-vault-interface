'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { Contract, hexlify, getBytes } from 'ethers';
import type { JsonRpcSigner } from 'ethers';
import type { Address } from 'viem';
import { decodeEventLog } from 'viem';

import { CONTRACT_ABI, CONTRACT_ADDRESS } from '../config/contracts';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { useEthersSigner } from '../hooks/useEthersSigner';
import { Header } from './Header';

type VaultEntry = {
  id: bigint;
  label: string;
  username: string;
  encryptedPassword: string;
  owner: Address;
  createdAt: bigint;
  deleted: boolean;
};

type DecryptedPassword = {
  password: string;
};

export function KeyVault() {
  const { address } = useAccount();
  const signerPromise = useEthersSigner();
  const { instance, isLoading: zamaLoading, error: zamaError } = useZamaInstance();
  const publicClient = usePublicClient();

  const [showAddForm, setShowAddForm] = useState(false);
  const [label, setLabel] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStoring, setIsStoring] = useState(false);
  const [decryptingId, setDecryptingId] = useState<bigint | null>(null);
  const [decrypted, setDecrypted] = useState<Record<string, DecryptedPassword>>({});
  const [deletingId, setDeletingId] = useState<bigint | null>(null);

  useEffect(() => {
    if (showAddForm) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showAddForm]);

  const {
    data: vaultData,
    refetch: refetchVault,
    isFetching: isFetchingVault,
    error: vaultError,
  } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getMyVault',
    account: address,
    query: {
      enabled: Boolean(address),
      refetchInterval: false,
    },
  });

  const refetchAndClearDecrypted = useCallback(async () => {
    setDecrypted({});
    await refetchVault();
  }, [refetchVault]);

  useEffect(() => {
    if (isFetchingVault) {
      setDecrypted({});
    }
  }, [isFetchingVault]);

  const entries = useMemo<VaultEntry[]>(() => {
    if (vaultData === undefined || vaultData === null) {
      return [];
    }

    if (Array.isArray(vaultData) && vaultData.length === 0) {
      return [];
    }

    const raw = vaultData as readonly {
      id: bigint;
      label: string;
      username: string;
      encryptedPassword: string;
      owner: Address;
      createdAt: bigint;
      deleted: boolean;
    }[];
    
    const filtered = raw.filter((item) => !item.deleted);
    
    return filtered
      .map((item) => ({
        id: item.id,
        label: item.label,
        username: item.username,
        encryptedPassword: item.encryptedPassword,
        owner: item.owner,
        createdAt: item.createdAt,
        deleted: item.deleted,
      }))
      .sort((a, b) => {
        if (a.createdAt > b.createdAt) return -1;
        if (a.createdAt < b.createdAt) return 1;
        return 0;
      });
  }, [vaultData]);

  const getErrorMessage = (err: unknown): string => {
    if (!(err instanceof Error)) {
      return 'An unexpected error occurred';
    }

    const errorMessage = err.message.toLowerCase();
    const errorCode = (err as any).code;
    const errorReason = (err as any).reason;

    if (
      errorCode === 4001 ||
      errorReason === 'rejected' ||
      errorMessage.includes('user rejected') ||
      errorMessage.includes('user denied') ||
      errorMessage.includes('action_rejected') ||
      errorMessage.includes('ethers-user-denied')
    ) {
      return 'Transaction was cancelled. Please try again when you are ready.';
    }

    if (errorMessage.includes('insufficient funds') || errorMessage.includes('insufficient balance')) {
      return 'Insufficient funds. Please ensure you have enough ETH to cover the transaction fees.';
    }

    if (errorMessage.includes('network') || errorMessage.includes('connection')) {
      return 'Network connection error. Please check your internet connection and try again.';
    }

    return err.message || 'An error occurred. Please try again.';
  };

  const { writeContract, data: hash, isPending: isPendingTx, error: writeError, reset: resetWrite } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed, isError: isReceiptError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });

  useEffect(() => {
    if (writeError) {
      setError(getErrorMessage(writeError));
      setIsStoring(false);
    }
    if (isReceiptError && receiptError) {
      setError('Transaction failed. Please check the transaction details on the block explorer.');
      setIsStoring(false);
    }
  }, [writeError, isReceiptError, receiptError]);

  const addEntry = useCallback(async () => {
    if (!label.trim()) {
      setError('Service name is required.');
      return;
    }
    if (!address) {
      setError('Please connect your wallet to create a new credential.');
      return;
    }
    if (!instance) {
      setError('Encryption service is initializing. Please wait a moment and try again.');
      return;
    }
    const signer = (await signerPromise) as JsonRpcSigner | undefined;
    if (!signer) {
      setError('Wallet signer not available.');
      return;
    }

    setIsStoring(true);
    setStatus('Encrypting credential with Fully Homomorphic Encryption...');
    setError(null);

    try {
      const buffer = instance.createEncryptedInput(CONTRACT_ADDRESS, address);

      const bytes = new TextEncoder().encode(password).slice(0, 31);
      const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
      const pwBigInt = BigInt('0x' + (hex || '0'));

      buffer.add256(pwBigInt);
      const encrypted = await buffer.encrypt();

      const handle =
        typeof encrypted.handles[0] === 'string'
          ? (encrypted.handles[0] as `0x${string}`)
          : (hexlify(encrypted.handles[0]) as `0x${string}`);

      const proof =
        typeof encrypted.inputProof === 'string'
          ? (encrypted.inputProof as `0x${string}`)
          : (hexlify(encrypted.inputProof) as `0x${string}`);

      setStatus('Storing encrypted credential on blockchain...');
      
      writeContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'addEntry',
        args: [label, username, handle, proof, handle],
      });
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      setIsStoring(false);
    }
  }, [label, username, password, address, instance, signerPromise, writeContract]);

  useEffect(() => {
    if (isConfirmed && hash && publicClient) {
      publicClient
        .getTransactionReceipt({ hash })
        .then((receipt) => {
          let vaultAddedFound = false;
          for (const log of receipt.logs) {
            try {
              const decoded = decodeEventLog({
                abi: CONTRACT_ABI,
                data: log.data,
                topics: log.topics,
              });
              
              if (decoded.eventName === 'VaultAdded') {
                vaultAddedFound = true;
                break;
              }
            } catch (err) {
            }
          }
        })
        .catch((err) => {
        });

      setStatus('Credential saved successfully!');
      setLabel('');
      setUsername('');
      setPassword('');
      
      refetchAndClearDecrypted();
      
      const timeoutId = setTimeout(() => {
        refetchAndClearDecrypted();
        setStatus(null);
        setShowAddForm(false);
      }, 2000);
      
      setIsStoring(false);
      
      return () => {
        clearTimeout(timeoutId);
      };
    }
  }, [isConfirmed, hash, refetchAndClearDecrypted, publicClient]);

  const decryptPassword = useCallback(
    async (entry: VaultEntry) => {
      if (!instance || !address) {
        setError('Please connect your wallet and ensure the encryption service is ready.');
        return;
      }
      const signer = (await signerPromise) as JsonRpcSigner | undefined;
      if (!signer) {
        setError('Wallet signer not available.');
        return;
      }

      setDecryptingId(entry.id);
      setError(null);

      try {
        const keypair = instance.generateKeypair();

        const startTimestamp = Math.floor(Date.now() / 1000).toString();
        const durationDays = '7';
        const contractAddresses = [CONTRACT_ADDRESS];

        const eip712 = instance.createEIP712(
          keypair.publicKey,
          contractAddresses,
          startTimestamp,
          durationDays,
        );

        const signature = await signer.signTypedData(
          eip712.domain,
          { UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification },
          eip712.message,
        );

        const result = await instance.userDecrypt(
          [
            {
              handle: entry.encryptedPassword,
              contractAddress: CONTRACT_ADDRESS,
            },
          ],
          keypair.privateKey,
          keypair.publicKey,
          signature.replace('0x', ''),
          contractAddresses,
          address,
          startTimestamp,
          durationDays,
        );

        const decrypted = result[entry.encryptedPassword];
        if (!decrypted) {
          throw new Error('Decryption result is empty.');
        }

        let hexPw = BigInt(decrypted).toString(16);
        if (hexPw.length % 2) hexPw = '0' + hexPw;

        const pwBytes = new Uint8Array(
          hexPw.match(/.{1,2}/g)?.map(b => parseInt(b, 16)) || [],
        );
        const trimmedBytes = pwBytes.filter((byte, index, arr) => {
          const remaining = arr.slice(index);
          return !remaining.every(b => b === 0);
        });
        const password = new TextDecoder().decode(trimmedBytes.length > 0 ? trimmedBytes : pwBytes);

        setDecrypted((prev) => ({
          ...prev,
          [entry.id.toString()]: { password },
        }));
      } catch (err) {
        const message = getErrorMessage(err);
        setError(message);
      } finally {
        setDecryptingId(null);
      }
    },
    [instance, address, signerPromise],
  );

  const deleteEntry = useCallback(
    async (id: bigint) => {
      if (!address) {
        setError('Please connect your wallet to remove credentials.');
        return;
      }

      setDeletingId(id);
      setError(null);

      try {
        writeContract({
          address: CONTRACT_ADDRESS,
          abi: CONTRACT_ABI,
          functionName: 'deleteEntry',
          args: [id],
        });
      } catch (err) {
        const message = getErrorMessage(err);
        setError(message);
        setDeletingId(null);
      }
    },
    [address, writeContract],
  );

  useEffect(() => {
    if (isConfirmed && hash && deletingId) {
      setStatus('Credential removed successfully!');
      setTimeout(() => {
        setStatus(null);
        refetchAndClearDecrypted();
      }, 2000);
      setDeletingId(null);
    }
  }, [isConfirmed, hash, deletingId, refetchAndClearDecrypted]);

  const handleCopyPassword = useCallback(
    async (password: string) => {
      try {
        await navigator.clipboard.writeText(password);
        setStatus('Password copied to clipboard successfully!');
        setTimeout(() => setStatus(null), 2000);
      } catch (err) {
        setError('Failed to copy password to clipboard. Please try again.');
      }
    },
    [],
  );

  return (
    <div className="key-vault-wrapper">
      <Header onAddClick={() => setShowAddForm(true)} />

      <main className="key-vault-main">
        {showAddForm && (
          <>
            <div 
              className="modal-overlay"
              onClick={() => {
                setShowAddForm(false);
                setLabel('');
                setUsername('');
                setPassword('');
                setStatus(null);
                setError(null);
              }}
            />
            <div className="modal-container">
              <section className="card upload-card modal-content">
                <div className="upload-card__header">
                  <h2>Create New Credential</h2>
                  <button
                    type="button"
                    className="close-button"
                    onClick={() => {
                      setShowAddForm(false);
                      setLabel('');
                      setUsername('');
                      setPassword('');
                      setStatus(null);
                      setError(null);
                    }}
                    aria-label="Close form"
                  >
                    ×
                  </button>
                </div>
                <p className="section-description">
                  Securely store your credentials with Fully Homomorphic Encryption. Your password will be encrypted and stored on-chain.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem' }}>
                  <div>
                    <label htmlFor="label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                      Service Name <span style={{ color: 'var(--accent-error)' }}>*</span>
                    </label>
                    <input
                      id="label"
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="e.g., Gmail, GitHub, AWS Console"
                      disabled={isStoring}
                      style={{
                        width: '100%',
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem',
                        transition: 'all 0.2s ease',
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = 'var(--accent-primary)';
                        e.target.style.boxShadow = '0 0 0 3px rgba(99, 102, 241, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = 'var(--border-color)';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                  </div>
                  <div>
                    <label htmlFor="username" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                      Username or Email
                    </label>
                    <input
                      id="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Enter your username or email address"
                      disabled={isStoring}
                      style={{
                        width: '100%',
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem',
                        transition: 'all 0.2s ease',
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = 'var(--accent-primary)';
                        e.target.style.boxShadow = '0 0 0 3px rgba(99, 102, 241, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = 'var(--border-color)';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                  </div>
                  <div>
                    <label htmlFor="password" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                      Password <span style={{ color: 'var(--accent-error)' }}>*</span>
                    </label>
                    <input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      disabled={isStoring}
                      style={{
                        width: '100%',
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem',
                        transition: 'all 0.2s ease',
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = 'var(--accent-primary)';
                        e.target.style.boxShadow = '0 0 0 3px rgba(99, 102, 241, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = 'var(--border-color)';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                  </div>
                </div>

                {status && <p className="status-message">{status}</p>}
                {error && <p className="error-message">{error}</p>}

                <div className="actions-row" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setShowAddForm(false);
                      setLabel('');
                      setUsername('');
                      setPassword('');
                      setStatus(null);
                      setError(null);
                    }}
                    disabled={isStoring || isPendingTx || isConfirming}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={addEntry}
                    disabled={!label.trim() || !password.trim() || zamaLoading || isStoring || isPendingTx || isConfirming}
                  >
                    {zamaLoading ? 'Initializing...' : isStoring || isPendingTx || isConfirming ? 'Saving...' : 'Save Credential'}
                  </button>
                </div>
              </section>
            </div>
          </>
        )}

        <section className="card">
          <div className="section-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', width: '100%' }}>
              <h2 style={{ margin: 0 }}>My Credentials</h2>
              {address && (
                <button
                  type="button"
                  onClick={() => refetchAndClearDecrypted()}
                  disabled={isFetchingVault}
                  title="Refresh credentials"
                  style={{
                    marginLeft: 'auto',
                    background: 'none',
                    border: 'none',
                    cursor: isFetchingVault ? 'not-allowed' : 'pointer',
                    padding: '0.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isFetchingVault ? 0.6 : 1,
                    transition: 'opacity 0.2s',
                  }}
                >
                  {isFetchingVault ? (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ animation: 'spin 1s linear infinite' }}
                    >
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                  ) : (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                      <path d="M21 3v5h-5" />
                      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                      <path d="M3 21v-5h5" />
                    </svg>
                  )}
                </button>
              )}
            </div>
            {address ? null : <p className="section-description"></p>}
          </div>

          {address && (
            <div className="files-list">
              {isFetchingVault ? (
                <p className="status-message">Loading credentials...</p>
              ) : entries.length === 0 ? (
                <div className="empty-state">
                  <div style={{ 
                    textAlign: 'center', 
                    padding: '3rem 2rem',
                    background: 'var(--bg-tertiary)',
                    borderRadius: '12px',
                    border: '1px dashed var(--border-color)'
                  }}>
                    <p style={{ 
                      margin: '0 0 1rem', 
                      color: 'var(--text-secondary)',
                      fontSize: '0.9rem'
                    }}>
                      No credentials stored yet.
                    </p>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => setShowAddForm(true)}
                    >
                      Create Your First Entry
                    </button>
                  </div>
                </div>
              ) : (
                entries.map((entry) => {
                  const decryptedPassword = decrypted[entry.id.toString()];
                  return (
                    <article key={entry.id.toString()} className="file-row">
                      <div className="file-row__meta">
                        <h3>{entry.label}</h3>
                        {entry.username && (
                          <p className="file-row__date" style={{ marginBottom: '0.5rem' }}>
                            {entry.username}
                          </p>
                        )}
                        <p className="file-row__date">
                          Created {new Date(Number(entry.createdAt) * 1000).toLocaleString()}
                        </p>
                      </div>
                      <div className="file-row__actions">
                        {decryptedPassword ? (
                          <div className="decrypted-panel">
                            <p className="mono">Password: {decryptedPassword.password}</p>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="primary-button"
                                onClick={() => handleCopyPassword(decryptedPassword.password)}
                                title="Copy password to clipboard"
                                style={{ fontSize: '0.85rem', padding: '0.625rem 1rem' }}
                              >
                                Copy Password
                              </button>
                              <button
                                type="button"
                                className="secondary-button"
                                onClick={() => deleteEntry(entry.id)}
                                disabled={deletingId === entry.id}
                                title="Remove this credential"
                                style={{ fontSize: '0.85rem', padding: '0.625rem 1rem' }}
                              >
                                {deletingId === entry.id ? 'Removing...' : 'Delete'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="primary-button"
                              onClick={() => decryptPassword(entry)}
                              disabled={decryptingId === entry.id}
                              style={{ fontSize: '0.85rem', padding: '0.625rem 1rem', flex: 1 }}
                            >
                              {decryptingId === entry.id ? 'Decrypting...' : 'Reveal Password'}
                            </button>
                            <button
                              type="button"
                              className="secondary-button"
                              onClick={() => deleteEntry(entry.id)}
                              disabled={deletingId === entry.id}
                              title="Remove this credential"
                              style={{ fontSize: '0.85rem', padding: '0.625rem 1rem' }}
                            >
                              {deletingId === entry.id ? 'Removing...' : 'Delete'}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
