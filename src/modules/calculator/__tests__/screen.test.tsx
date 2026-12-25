/** The whole screen, driven by its keys: number help and the calm view add to it and never change an answer. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Calculator from '../../../../app/calculator';
import { defaultAids } from '../../../features/numberHelp';
import { feel } from '../../../feel/feel';
import { initI18n } from '../../../i18n';
import { useSettings } from '../../../state/settings';
import { ThemeProvider } from '../../../ui/theme';
import { useCalcHistory } from '../historyStore';

jest.mock('react-native-worklets', () => ({ scheduleOnRN: (f: (...a: unknown[]) => void, ...a: unknown[]) => f(...a), scheduleOnUI: () => {} }));
// motion is not under test: the few things the screen animates with, standing still
jest.mock('react-native-reanimated', () => {
  const { View, Text, ScrollView } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  const same = (v: unknown) => v;
  return {
    __esModule: true,
    default: { View, Text, ScrollView, createAnimatedComponent: same },
    createAnimatedComponent: same,
    useSharedValue: (v: unknown) => React.useState(() => { let now = v; return { get: () => now, set: (n: unknown) => { now = n; } }; })[0],
    useAnimatedStyle: () => ({}),
    useAnimatedProps: () => ({}),
    useDerivedValue: (f: () => unknown) => ({ get: f }),
    useReducedMotion: () => true,
    cancelAnimation: () => {},
    withSpring: same, withTiming: same, withDelay: (_: number, v: unknown) => v, withSequence: same, withRepeat: same,
    interpolate: () => 0, interpolateColor: () => 'transparent', runOnJS: same,
    Easing: { out: same, in: same, inOut: same, cubic: same, quad: same, linear: same, bezier: () => same },
    Extrapolation: { CLAMP: 'clamp' },
    ReduceMotion: { Never: 'never', System: 'system', Always: 'always' },
  };
});
jest.mock('../../../modules/switcher/ModuleHeader', () => ({ ModuleHeader: () => null }));
jest.mock('../../../feel/feel', () => ({ feel: jest.fn() }));
let mockParams: { expr?: string } = {};
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useLocalSearchParams: () => mockParams }));

initI18n('en');

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = () => render(<SafeAreaProvider initialMetrics={metrics}><ThemeProvider><Calculator /></ThemeProvider></SafeAreaProvider>);

// number help renames a key to the word under it, so keys are found by the symbol drawn on them
const tap = async (label: string) => {
  const found = screen.getAllByText(label, { includeHiddenElements: true });
  await fireEvent.press(found[found.length - 1]);
};
const run = async (keys: string[]) => {
  await fireEvent.press(screen.getByText('AC'));
  for (const k of keys) await tap(k);
};

const SUMS = [['1', '2', '4', '3', '+', '1', '1', '9', '4'], ['1', 'a/b', '3', '+', '1', 'a/b', '6'], ['2', 'a/b', '3', '=', '^', '2'], ['√', '2'], ['7', '÷', '0']];

async function answers(state: Partial<ReturnType<typeof useSettings.getState>>) {
  useSettings.setState({ assist: false, numberHelp: false, helpAids: defaultAids(), language: 'en', ...state });
  useCalcHistory.getState().clear();
  const view = await show();
  const out: string[] = [];
  for (const keys of SUMS) {
    await run([...keys, '=']);
    out.push(useCalcHistory.getState().entries.map((e) => `${e.expr} = ${e.answer}`).join('; '));
  }
  await act(async () => { view.unmount(); });
  return out;
}

it('gives the same answers with number help off, on, and in the calm view', async () => {
  const off = await answers({});
  expect(off[0]).toContain('1243+1194 = 2437');
  expect(off[2]).toContain('(2/3)^2 = 4/9');
  expect(await answers({ numberHelp: true })).toEqual(off);
  expect(await answers({ assist: true })).toEqual(off);
});

it.each([['number help', { numberHelp: true }], ['the calm view', { assist: true }]])('"=" on an unfinished line is quiet with %s', async (_name, state) => {
  useSettings.setState({ assist: false, numberHelp: false, helpAids: defaultAids(), language: 'en', ...state });
  await show();
  await run(['2', '+']);
  (feel as jest.Mock).mockClear();
  await tap('=');
  expect(feel).not.toHaveBeenCalledWith('error');
  expect(screen.getByText('not finished yet. keep typing.', { includeHiddenElements: true })).toBeTruthy();
});

// Home's "pick up" and Search's recent sum open the calculator with the sum in the link
it('opens with the sum from the link, and takes a new one while already open', async () => {
  useSettings.setState({ assist: false, numberHelp: false, helpAids: defaultAids(), language: 'en' });
  mockParams = { expr: '12+34' };
  const view = await show();
  expect(screen.getByLabelText('12+34')).toBeTruthy();
  mockParams = { expr: '√2+5%' };
  await view.rerender(<SafeAreaProvider initialMetrics={metrics}><ThemeProvider><Calculator /></ThemeProvider></SafeAreaProvider>);
  expect(screen.getByLabelText('√2+5%')).toBeTruthy();
  mockParams = {};
});
