import { describe, it, expect, vi } from 'vitest';
import { ErrorHandler, ErrorType } from '../errorHandler.js';

describe('ErrorHandler', () => {
  it('should categorize Redis errors as storage errors', () => {
    const error = new Error('redis connection failed');
    const gameError = ErrorHandler.handleError(error, 'user123');

    expect(gameError.type).toBe(ErrorType.STORAGE_ERROR);
    expect(gameError.message).toBe('Unable to save game progress. Please try again.');
    expect(gameError.userId).toBe('user123');
    expect(gameError.timestamp).toBeInstanceOf(Date);
  });

  it('should categorize validation errors as game logic errors', () => {
    const error = new Error('invalid creature evolution requirement');
    const gameError = ErrorHandler.handleError(error);

    expect(gameError.type).toBe(ErrorType.GAME_LOGIC_ERROR);
    expect(gameError.message).toBe('invalid creature evolution requirement');
  });

  it('should categorize input errors as user input errors', () => {
    const error = new Error('input validation failed');
    const gameError = ErrorHandler.handleError(error);

    expect(gameError.type).toBe(ErrorType.USER_INPUT_ERROR);
    expect(gameError.message).toBe('Invalid action. Please check your input and try again.');
  });

  it('should default to unknown error for unrecognized errors', () => {
    const error = new Error('some random error');
    const gameError = ErrorHandler.handleError(error);

    expect(gameError.type).toBe(ErrorType.UNKNOWN_ERROR);
    expect(gameError.message).toBe('An unexpected error occurred. Please try again.');
  });

  it('should provide user-friendly messages', () => {
    const storageError = { type: ErrorType.STORAGE_ERROR } as any;
    const gameLogicError = { type: ErrorType.GAME_LOGIC_ERROR, message: 'Custom message' } as any;
    const inputError = { type: ErrorType.USER_INPUT_ERROR } as any;
    const unknownError = { type: ErrorType.UNKNOWN_ERROR } as any;

    expect(ErrorHandler.getUserMessage(storageError)).toBe('Connection issue detected. Your progress may not be saved. Please try again.');
    expect(ErrorHandler.getUserMessage(gameLogicError)).toBe('Custom message');
    expect(ErrorHandler.getUserMessage(inputError)).toBe('Invalid action. Please check your selection and try again.');
    expect(ErrorHandler.getUserMessage(unknownError)).toBe('Something went wrong. Please refresh and try again.');
  });
});