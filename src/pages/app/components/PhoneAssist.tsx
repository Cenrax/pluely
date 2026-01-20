import { useState, useEffect } from "react";
import {
  Button,
  Popover,
  PopoverTrigger,
  PopoverContent,
  ScrollArea,
} from "@/components";
import {
  PhoneIcon,
  LoaderIcon,
  XIcon,
  RefreshCwIcon,
  SparklesIcon,
  MicIcon,
  MicOffIcon,
  HeadphonesIcon,
} from "lucide-react";
import { usePhoneAssist, useWindowResize } from "@/hooks";
import { TrashIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Markdown } from "@/components/Markdown";

interface PhoneAssistProps {
  lastTranscription?: string;
  accumulatedTranscription?: string;
  capturing?: boolean;
  isProcessing?: boolean;
  isPeriodicMode?: boolean;
  periodicChunkCount?: number;
  startPeriodicCapture?: () => Promise<void>;
  stopPeriodicCapture?: (options?: { preserveTranscription?: boolean }) => Promise<void>;
  clearAccumulatedTranscription?: () => void;
  onActiveChange?: (active: boolean) => void;
}

export const PhoneAssist = ({ 
  lastTranscription, 
  accumulatedTranscription,
  capturing, 
  isProcessing,
  isPeriodicMode,
  periodicChunkCount,
  startPeriodicCapture, 
  stopPeriodicCapture,
  clearAccumulatedTranscription,
  onActiveChange,
}: PhoneAssistProps) => {
  const {
    isConnected,
    isConnecting,
    isLoading,
    response,
    error,
    disconnect,
    sendTranscript,
    resetConversation,
    clearResponse,
  } = usePhoneAssist();

  const { resizeWindow } = useWindowResize();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  // Notify parent when Phone Assist popover opens/closes
  useEffect(() => {
    onActiveChange?.(isPopoverOpen);
  }, [isPopoverOpen, onActiveChange]);

  const handleGetAnswer = async () => {
    // Use accumulated transcription for Phone Assist
    const transcriptToSend = accumulatedTranscription || lastTranscription;
    if (transcriptToSend) {
      await sendTranscript(transcriptToSend);
    }
  };

  const handleNewConversation = () => {
    resetConversation();
    clearResponse();
    clearAccumulatedTranscription?.();
  };

  const handleClose = async () => {
    // Stop capture if running
    if (capturing) {
      await stopPeriodicCapture?.({ preserveTranscription: false });
    }
    setIsPopoverOpen(false);
    resizeWindow(false);
    if (!isLoading) {
      disconnect();
      clearResponse();
    }
  };

  const handleToggleCapture = async () => {
    if (capturing) {
      await stopPeriodicCapture?.({ preserveTranscription: true });
    } else {
      await startPeriodicCapture?.();
    }
  };

  const getButtonIcon = () => {
    if (isConnecting || isLoading) {
      return <LoaderIcon className="h-4 w-4 animate-spin" />;
    }
    return <PhoneIcon className="h-4 w-4" />;
  };

  const getButtonTitle = () => {
    if (isConnecting) return "Connecting to Phone Assist...";
    if (isLoading) return "Getting response...";
    if (isConnected) return "Phone Assist (Connected)";
    return "Phone Assist";
  };

  return (
    <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          title={getButtonTitle()}
          className={cn(
            "cursor-pointer",
            isConnected && "bg-blue-50 hover:bg-blue-100",
            (isConnecting || isLoading) && "opacity-70"
          )}
          onClick={() => {
            console.log("Phone Assist button clicked");
            setIsPopoverOpen(true);
            resizeWindow(true);
          }}
        >
          {getButtonIcon()}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        side="bottom"
        className="w-screen p-0 border shadow-lg overflow-hidden border-input/50"
        sideOffset={8}
      >
        <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden">
          {/* Header */}
          <div className="flex-shrink-0 p-3 border-b border-border/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PhoneIcon className="h-4 w-4 text-blue-500" />
                <h2 className="font-semibold text-sm">Phone Assist</h2>
                {isConnected && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-100 text-green-700">
                    Connected
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {/* New Conversation Button */}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleNewConversation}
                  className="h-6 text-[10px] gap-1 px-2"
                  title="Start new conversation"
                  disabled={isLoading}
                >
                  <RefreshCwIcon className="w-3 h-3" />
                  New
                </Button>

                {/* Close Button */}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  title="Close"
                  onClick={handleClose}
                >
                  <XIcon className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>

          {/* Content */}
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-3 space-y-3">
              {/* Error Display */}
              {error && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200">
                  <div>
                    <p className="text-[10px] font-medium text-red-800">Error</p>
                    <p className="text-[10px] text-red-700">{error}</p>
                  </div>
                </div>
              )}

              {/* Accumulated Transcription Preview */}
              {(accumulatedTranscription || lastTranscription) && (
                <div className="p-2 rounded-lg bg-muted/50 border border-border/50">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[10px] font-medium text-muted-foreground">
                      {isPeriodicMode ? `Live Transcription (${periodicChunkCount || 0} chunks):` : "Transcription:"}
                    </p>
                    {(accumulatedTranscription || lastTranscription) && !capturing && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={clearAccumulatedTranscription}
                        className="h-5 w-5 p-0"
                        title="Clear transcription"
                      >
                        <TrashIcon className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  <p className="text-xs max-h-32 overflow-y-auto">
                    {accumulatedTranscription || lastTranscription}
                  </p>
                </div>
              )}

              {/* Response Display */}
              {(response || isLoading) && (
                <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200/50">
                  <p className="text-[10px] font-medium text-blue-700 mb-2">
                    Phone Assist Response:
                  </p>
                  {isLoading && !response ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <LoaderIcon className="h-3 w-3 animate-spin" />
                      Getting response...
                    </div>
                  ) : (
                    <div className="text-sm prose prose-sm max-w-none">
                      <Markdown>{response}</Markdown>
                    </div>
                  )}
                </div>
              )}

              {/* Instructions when no response */}
              {!response && !isLoading && !error && (
                <div className="text-center py-4 text-muted-foreground">
                  <PhoneIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-xs">
                    {capturing
                      ? "Listening... Speak now"
                      : lastTranscription
                      ? "Click 'Get Answer' to get assistance"
                      : "Click 'Start Listening' to capture audio"}
                  </p>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Controls */}
          <div className="flex-shrink-0 border-t border-border/50 p-3">
            <div className="flex flex-col gap-3">
              {/* Audio Capture Control */}
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleToggleCapture}
                  disabled={isProcessing || isLoading}
                  variant={capturing ? "destructive" : "outline"}
                  className="flex-1 gap-2"
                >
                  {isProcessing ? (
                    <>
                      <LoaderIcon className="h-4 w-4 animate-spin" />
                      Transcribing...
                    </>
                  ) : capturing ? (
                    <>
                      <MicOffIcon className="h-4 w-4" />
                      Stop Listening
                    </>
                  ) : (
                    <>
                      <HeadphonesIcon className="h-4 w-4" />
                      Start Listening
                    </>
                  )}
                </Button>
              </div>

              {/* Transcription Status */}
              {capturing && (
                <div className="flex items-center gap-2 text-xs text-blue-600">
                  <MicIcon className="h-3 w-3 animate-pulse" />
                  <span>
                    {isPeriodicMode 
                      ? `Recording... (transcribing every 5 seconds)` 
                      : "Listening to system audio..."}
                  </span>
                </div>
              )}
              
              {(accumulatedTranscription || lastTranscription) && !capturing && (
                <div className="flex items-center gap-2 text-xs text-green-600">
                  <MicIcon className="h-3 w-3" />
                  <span>Transcription ready</span>
                </div>
              )}
              
              {/* Get Answer Button */}
              <Button
                onClick={handleGetAnswer}
                disabled={isLoading || (!accumulatedTranscription && !lastTranscription)}
                className="w-full gap-2"
              >
                {isLoading ? (
                  <>
                    <LoaderIcon className="h-4 w-4 animate-spin" />
                    Getting Answer...
                  </>
                ) : (
                  <>
                    <SparklesIcon className="h-4 w-4" />
                    Get Answer
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
