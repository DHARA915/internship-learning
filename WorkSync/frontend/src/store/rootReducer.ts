import { combineReducers } from '@reduxjs/toolkit';
import ui from './slices/ui.slice';
import employeeList from './slices/employee/employeeList.slice';

export const rootReducer = combineReducers({ ui, employeeList });
