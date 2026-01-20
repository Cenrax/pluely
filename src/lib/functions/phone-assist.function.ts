/**
 * Phone Assist WebSocket Service
 * 
 * Connects to the Wingman copilot WebSocket endpoint to get AI assistance
 * for phone conversations based on transcripts.
 */

const PHONE_ASSIST_WS_BASE_URL = "wss://uat-copilot.getwingman.io/api/v1/agent/ws/agent";

export interface PhoneAssistMessage {
  type: "query";
  client_request_id: string;
  conversation_id: string;
  query: string;
  conversation_history: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
}

export interface PhoneAssistResponse {
  type: "answer_end" | "answer_chunk" | "error";
  client_request_id: string;
  timestamp: number;
  full_answer?: string;
  chunk?: string;
  token_usage: null | object;
  tools_used: string[];
  error?: string;
}

export interface PhoneAssistCallbacks {
  onMessage: (response: PhoneAssistResponse) => void;
  onError: (error: Event | Error) => void;
  onOpen: () => void;
  onClose: () => void;
}

/**
 * Generate a unique request ID
 */
export function generatePhoneAssistRequestId(): string {
  return `req_${Date.now()}`;
}

/**
 * Generate a unique conversation ID for phone assist
 */
export function generatePhoneAssistConversationId(): string {
  return `conv-${Date.now()}`;
}

/**
 * Create and manage a WebSocket connection to the Phone Assist endpoint
 */
export class PhoneAssistService {
  private ws: WebSocket | null = null;
  private conversationId: string;
  private callbacks: PhoneAssistCallbacks;
  private conversationHistory: Array<{ role: "user" | "assistant"; content: string }> = [];

  constructor(callbacks: PhoneAssistCallbacks) {
    this.conversationId = generatePhoneAssistConversationId();
    this.callbacks = callbacks;
  }

  /**
   * Connect to the WebSocket endpoint
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const url = `${PHONE_ASSIST_WS_BASE_URL}/${this.conversationId}?interface=phone-copilot`;
        this.ws = new WebSocket(url);

        this.ws.onopen = () => {
          this.callbacks.onOpen();
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const data: PhoneAssistResponse = JSON.parse(event.data);
            this.callbacks.onMessage(data);
            
            // Store assistant response in history
            if (data.type === "answer_end" && data.full_answer) {
              this.conversationHistory.push({
                role: "assistant",
                content: data.full_answer,
              });
            }
          } catch (error) {
            console.error("Failed to parse WebSocket message:", error);
          }
        };

        this.ws.onerror = (error) => {
          this.callbacks.onError(error);
          reject(error);
        };

        this.ws.onclose = () => {
          this.callbacks.onClose();
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Send a transcript/query to the Phone Assist endpoint
   */
  sendQuery(query: string): string | null {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error("WebSocket is not connected");
      return null;
    }

    const requestId = generatePhoneAssistRequestId();
    
    // Add user message to history
    this.conversationHistory.push({
      role: "user",
      content: query,
    });

    const message: PhoneAssistMessage = {
      type: "query",
      client_request_id: requestId,
      conversation_id: this.conversationId,
      query: query,
      conversation_history: [...this.conversationHistory],
    };

    this.ws.send(JSON.stringify(message));
    return requestId;
  }

  /**
   * Check if WebSocket is connected
   */
  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  /**
   * Get the current conversation ID
   */
  getConversationId(): string {
    return this.conversationId;
  }

  /**
   * Get conversation history
   */
  getConversationHistory(): Array<{ role: "user" | "assistant"; content: string }> {
    return [...this.conversationHistory];
  }

  /**
   * Reset conversation (new conversation ID and clear history)
   */
  resetConversation(): void {
    this.conversationId = generatePhoneAssistConversationId();
    this.conversationHistory = [];
  }

  /**
   * Disconnect from the WebSocket
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
