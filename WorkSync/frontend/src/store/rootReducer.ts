import { combineReducers } from '@reduxjs/toolkit';
import ui from './slices/ui.slice';

export const rootReducer = combineReducers({ ui });
