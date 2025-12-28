'use client';

import { useQuery } from "@tanstack/react-query";

let sdkInitialized = false;

function waitForSDK(maxWait = 10000): Promise<typeof window.relayerSDK> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("window is not defined"));
      return;
    }

    if (window.relayerSDK && typeof window.relayerSDK.initSDK === "function") {
      resolve(window.relayerSDK);
      return;
    }

    const startTime = Date.now();
    const checkInterval = setInterval(() => {
      if (window.relayerSDK && typeof window.relayerSDK.initSDK === "function") {
        clearInterval(checkInterval);
        resolve(window.relayerSDK);
      } else if (Date.now() - startTime > maxWait) {
        clearInterval(checkInterval);
        reject(new Error("Relayer SDK failed to load within timeout"));
      }
    }, 100);
  });
}

export function useZamaInstance() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["zamaRelayerInstance"],
    queryFn: async () => {
      if (typeof window === "undefined") {
        return null;
      }

      const sdk = await waitForSDK();

      const { initSDK, createInstance } = sdk;

      if (typeof initSDK !== "function") {
        throw new Error("initSDK is not available on window.relayerSDK");
      }

      if (typeof createInstance !== "function") {
        throw new Error("createInstance is not available on window.relayerSDK");
      }

      if (!sdkInitialized) {
        try {
          await initSDK();
        } catch (initError) {
          throw initError;
        }
        sdkInitialized = true;
      }

      const config = sdk.ZamaEthereumConfig || sdk.SepoliaConfig;

      if (!config) {
        throw new Error(
          "Config (ZamaEthereumConfig or SepoliaConfig) is not available on window.relayerSDK after initialization"
        );
      }

      if (typeof config !== "object") {
        throw new Error(`Config is not an object, got: ${typeof config}`);
      }

      if (!("verifyingContractAddressDecryption" in config)) {
        throw new Error("Config is missing required property: verifyingContractAddressDecryption");
      }

      try {
        const instance = await createInstance(config);
        return instance;
      } catch (createError) {
        throw createError;
      }
    },
    enabled: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    retry: (failureCount: number) => {
      if (typeof window !== "undefined" && !window.relayerSDK && failureCount < 10) {
        return true;
      }
      return false;
    },
    retryDelay: 1_000,
    staleTime: 60 * 60_000,
  });

  return {
    instance: data || null,
    isLoading,
    error: isError ? (error instanceof Error ? error.message : "Failed to initialize Zama instance") : null,
  };
}
