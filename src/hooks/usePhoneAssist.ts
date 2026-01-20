import { useState, useCallback, useRef, useEffect } from "react";
import {
  PhoneAssistService,
  PhoneAssistResponse,
} from "@/lib/functions/phone-assist.function";

export interface PhoneAssistState {
  isConnected: boolean;
  isConnecting: boolean;
  isLoading: boolean;
  response: string;
  error: string | null;
  conversationId: string | null;
}

export function usePhoneAssist() {
  const [state, setState] = useState<PhoneAssistState>({
    isConnected: false,
    isConnecting: false,
    isLoading: false,
    response: "",
    error: null,
    conversationId: null,
  });

  const serviceRef = useRef<PhoneAssistService | null>(null);

  const handleMessage = useCallback((response: PhoneAssistResponse) => {
    if (response.type === "answer_end" && response.full_answer) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        response: response.full_answer || "",
        error: null,
      }));
    } else if (response.type === "answer_chunk" && response.chunk) {
      setState((prev) => ({
        ...prev,
        response: prev.response + response.chunk,
      }));
    } else if (response.type === "error") {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: response.error || "Unknown error occurred",
      }));
    }
  }, []);

  const handleError = useCallback((error: Event | Error) => {
    console.error("Phone Assist WebSocket error:", error);
    setState((prev) => ({
      ...prev,
      isConnected: false,
      isConnecting: false,
      isLoading: false,
      error: "Connection error. Please try again.",
    }));
  }, []);

  const handleOpen = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isConnected: true,
      isConnecting: false,
      error: null,
    }));
  }, []);

  const handleClose = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isConnected: false,
      isConnecting: false,
    }));
  }, []);

  const connect = useCallback(async () => {
    if (serviceRef.current?.isConnected()) {
      return;
    }

    setState((prev) => ({
      ...prev,
      isConnecting: true,
      error: null,
    }));

    try {
      serviceRef.current = new PhoneAssistService({
        onMessage: handleMessage,
        onError: handleError,
        onOpen: handleOpen,
        onClose: handleClose,
      });

      await serviceRef.current.connect();
      
      setState((prev) => ({
        ...prev,
        conversationId: serviceRef.current?.getConversationId() || null,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        isConnecting: false,
        error: "Failed to connect to Phone Assist service",
      }));
    }
  }, [handleMessage, handleError, handleOpen, handleClose]);

  const disconnect = useCallback(() => {
    if (serviceRef.current) {
      serviceRef.current.disconnect();
      serviceRef.current = null;
    }
    setState((prev) => ({
      ...prev,
      isConnected: false,
      isConnecting: false,
    }));
  }, []);

  const sendTranscript = useCallback(
    async (transcript: string) => {
      if (!transcript.trim()) {
        setState((prev) => ({
          ...prev,
          error: "No transcript to send",
        }));
        return;
      }

      // Connect if not already connected
      if (!serviceRef.current?.isConnected()) {
        await connect();
        // Wait a bit for connection to establish
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      if (!serviceRef.current?.isConnected()) {
        setState((prev) => ({
          ...prev,
          error: "Failed to establish connection",
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        isLoading: true,
        response: "",
        error: null,
      }));

      const requestId = serviceRef.current.sendQuery(transcript);
      if (!requestId) {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: "Failed to send transcript",
        }));
      }
    },
    [connect]
  );

  const resetConversation = useCallback(() => {
    if (serviceRef.current) {
      serviceRef.current.resetConversation();
      setState((prev) => ({
        ...prev,
        response: "",
        error: null,
        conversationId: serviceRef.current?.getConversationId() || null,
      }));
    }
  }, []);

  const clearResponse = useCallback(() => {
    setState((prev) => ({
      ...prev,
      response: "",
      error: null,
    }));
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (serviceRef.current) {
        serviceRef.current.disconnect();
        serviceRef.current = null;
      }
    };
  }, []);

  return {
    ...state,
    connect,
    disconnect,
    sendTranscript,
    resetConversation,
    clearResponse,
  };
}

export type UsePhoneAssistReturn = ReturnType<typeof usePhoneAssist>;
