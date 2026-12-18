import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shotEnum } from '../src/shot/params';
import type { ModuleExample } from '../src/modules/examples';
import { LoanPanel } from '../src/modules/loans/LoanPanel';
import { MortgagePanel } from '../src/modules/loans/MortgagePanel';
import { RentBuyPanel } from '../src/modules/loans/RentBuyPanel';
import { EXAMPLES, type Mode, type Seed } from '../src/modules/loans/seeds';
import { Enter, Pill, Row, Screen, withTool } from '../src/ui';

const MODES: readonly Mode[] = ['loan', 'mortgage', 'rentbuy'];

function Loans() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>(shotEnum('mode', MODES, 'loan'));
  // a tapped example remounts the form (new key) with that example's numbers, and switches to its mode
  const [seed, setSeed] = useState<{ n: number; ex: Seed } | null>(null);
  const applyExample = (e: ModuleExample) => {
    const ex = EXAMPLES[e.index];
    setMode(ex.mode);
    setSeed((s) => ({ n: (s?.n ?? 0) + 1, ex }));
  };
  const ex = seed?.ex;
  return (
    <Screen title={t('loans.title')} moduleId="loans" onExample={applyExample}>
      <Row style={{ marginBottom: 8 }}>
        {MODES.map((id) => (
          <Pill key={id} label={t(`loans.mode.${id}`)} selected={mode === id} onPress={() => setMode(id)} />
        ))}
      </Row>
      {/* the form steps in (the enter token) whenever it is new: first show, another mode, or an example filled in */}
      <Enter key={`${mode}-${seed?.n ?? 0}`}>
        {mode === 'loan' ? <LoanPanel seed={ex?.mode === 'loan' ? ex.seed : undefined} />
          : mode === 'mortgage' ? <MortgagePanel seed={ex?.mode === 'mortgage' ? ex.seed : undefined} />
          : <RentBuyPanel seed={ex?.mode === 'rentbuy' ? ex.seed : undefined} />}
      </Enter>
    </Screen>
  );
}

export default withTool('loans', Loans);
