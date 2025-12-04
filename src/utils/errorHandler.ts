export enum ErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  STORAGE_ERROR = 'STORAGE_ERROR',
  GAME_LOGIC_ERROR = 'GAME_LOGIC_ERROR',
  USER_INPUT_ERROR = 'USER_INPUT_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

export interface GameError {
  type: ErrorType;
  message: string;
  details?: any;
  timestamp: Date;
  userId?: string;
}

export class ErrorHandler {
  /**
   * Handle and categorize errors
   */
  static handleError(error: any, userId?: string): GameError {
    const timestamp = new Date();
    const errorMessage = error.message || String(error);
    
    // Network/Redis errors
    if (errorMessage.includes('redis') || errorMessage.includes('connection')) {
      return {
        type: ErrorType.STORAGE_ERROR,
        message: 'Unable to save game progress. Please try again.',
        details: errorMessage,
        timestamp,
        userId
      };
    }

    // Game logic errors - expanded to include energy and level requirements
    // Note: "not found" errors for entities (Player, Creature, Battle) are treated as unknown errors
    // while "not found" errors for game logic (system not found, etc.) are game logic errors
    if (errorMessage.includes('invalid') || 
        errorMessage.includes('requirement') ||
        errorMessage.includes('Insufficient') ||
        errorMessage.includes('Requires level') ||
        errorMessage.includes('Must first discover') ||
        errorMessage.includes('Cannot access') ||
        errorMessage.includes('locked')) {
      return {
        type: ErrorType.GAME_LOGIC_ERROR,
        message: errorMessage,
        details: error,
        timestamp,
        userId
      };
    }
    
    // Entity not found errors should be treated as unknown errors for user-facing messages
    if (errorMessage.includes('not found') || errorMessage.includes('Not found')) {
      return {
        type: ErrorType.UNKNOWN_ERROR,
        message: 'Something went wrong. Please refresh and try again.',
        details: errorMessage,
        timestamp,
        userId
      };
    }

    // User input errors
    if (errorMessage.includes('input') || errorMessage.includes('validation')) {
      return {
        type: ErrorType.USER_INPUT_ERROR,
        message: 'Invalid action. Please check your input and try again.',
        details: errorMessage,
        timestamp,
        userId
      };
    }

    // Default to unknown error
    return {
      type: ErrorType.UNKNOWN_ERROR,
      message: 'An unexpected error occurred. Please try again.',
      details: errorMessage,
      timestamp,
      userId
    };
  }

  /**
   * Log error for debugging
   */
  static logError(gameError: GameError): void {
    console.error(`[${gameError.type}] ${gameError.message}`, {
      details: gameError.details,
      timestamp: gameError.timestamp,
      userId: gameError.userId
    });
  }

  /**
   * Get user-friendly error message
   */
  static getUserMessage(gameError: GameError): string {
    switch (gameError.type) {
      case ErrorType.STORAGE_ERROR:
        return 'Connection issue detected. Your progress may not be saved. Please try again.';
      case ErrorType.GAME_LOGIC_ERROR:
        return gameError.message;
      case ErrorType.USER_INPUT_ERROR:
        return 'Invalid action. Please check your selection and try again.';
      default:
        return 'Something went wrong. Please refresh and try again.';
    }
  }
}