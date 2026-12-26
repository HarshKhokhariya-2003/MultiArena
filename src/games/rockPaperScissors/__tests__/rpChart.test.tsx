jest.mock('@shopify/react-native-skia', () => require('../testing/skiaMock').skiaModule);
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { HAND_SETS } from '../RPSSupport';
import { ADVANCED_CHOICES } from '../RPSRules';
import { HandIcon, handIconPicture } from '../components/HandIcon';
import { RulesChart, VerbList } from '../components/RulesChart';
import { ChoiceStrip } from '../components/ChoiceStrip';

describe('drawn components with a recording canvas', () => {
  it('renders the beats-graph for both variants and lists every verb', async () => {
    for (const variant of ['standard', 'advanced'] as const) {
      await render(<><RulesChart variant={variant} set="robot" size={280} /><VerbList variant={variant} /></>);
      expect(screen.getByTestId('rps-chart')).toBeTruthy();
      expect(screen.getByTestId('rps-verbs').props.children).toHaveLength(variant === 'standard' ? 3 : 10);
      expect(screen.getByTestId('rps-chart').props.accessibilityLabel).toMatch(/Paper covers Rock/);
    }
  });
  it('draws a hand icon for every pose and collection, caching the picture', () => {
    for (const set of HAND_SETS) for (const pose of ADVANCED_CHOICES) {
      const pic = handIconPicture(set, pose, 0, 48) as unknown as { svg: { stat: { draws: number } } };
      expect(pic.svg.stat.draws).toBeGreaterThan(10);
      expect(handIconPicture(set, pose, 0, 48)).toBe(pic);
    }
  });
  it('shows hand buttons that are pose pictures, not text glyphs, and respects locked state', async () => {
    const onSelect = jest.fn(); const onLock = jest.fn();
    await render(<ChoiceStrip player={0} choices={ADVANCED_CHOICES} set="gloves" selected="spock" locked={false} disabled={false} iconSize={44} caption="Ann" onSelect={onSelect} onLock={onLock} />);
    expect(screen.getByTestId('rps-p1-choice-spock').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('rps-p1-lock').props.accessibilityLabel).toBe('Lock in');
    await render(<HandIcon set="classic" pose="lizard" team={1} size={40} testID="icon" />);
    expect(screen.getByTestId('icon', { hidden: true })).toBeTruthy();
  });
});
