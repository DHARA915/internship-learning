import { combineReducers } from '@reduxjs/toolkit';
import ui from './slices/ui.slice';
import employeeProfile from './slices/employee/employeeProfile.slice';
import lists from './slices/lists.slice';

export const rootReducer = combineReducers({ ui, employeeProfile, lists });
