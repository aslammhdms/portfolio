/**
 * The part of a project page that goes below the case study: how it works, the decisions
 * worth explaining and what it does not do. Only for public code, because every decision
 * links to the lines that make it and to the test that holds it. The links are pinned to
 * one commit, so they keep pointing at the code described here.
 *
 * Wording is a DRAFT for Aslam's sign-off; each statement was read off the code at that commit.
 */
import { SPENDSHEET_REPO, type DiagramNode, type OwnedNode } from './diagrams';
import type { ProjectId } from './projects';

export interface Decision {
  title: string;
  problem: string;
  decision: string;
  code: { label: string; href: string };
  test: { label: string; href: string };
}

/** Frames from top to bottom, each with the parts inside it. */
export interface Flow {
  label: string;
  title: string;
  frames: (OwnedNode & { items: DiagramNode[] })[];
}

export interface DeepDive {
  flow: Flow;
  steps: string[];
  decisions: Decision[];
  limits: string[];
}

const COMMIT = '8aebfa3';
const at = (path: string, from: number, to?: number) => `${SPENDSHEET_REPO}/blob/${COMMIT}/${path}#L${from}${to ? `-L${to}` : ''}`;
const ENGINE = 'lib/data/remote/sync_engine.dart';
const QUEUE = 'lib/data/local/sync_queue_dao.dart';
const TESTS = 'test/data/remote/sync_engine_test.dart';

const spendsheet: DeepDive = {
  flow: {
    label: 'Sync path',
    title: 'SpendSheet: how a change reaches the spreadsheet',
    frames: [
      {
        id: 'phone',
        label: 'On the phone',
        owner: 'built',
        items: [
          { id: 'screens', label: 'Screens', detail: 'Riverpod' },
          { id: 'database', label: 'Local database', detail: 'SQLite' },
          { id: 'queue', label: 'Sync queue', detail: 'One entry per record' },
        ],
      },
      {
        id: 'engine',
        label: 'Sync engine',
        owner: 'built',
        items: [
          { id: 'push', label: 'Push', detail: 'Queued changes first' },
          { id: 'pull', label: 'Pull', detail: '8 record types' },
          { id: 'apply', label: 'Apply', detail: 'Skips queued records' },
        ],
      },
      {
        id: 'sheet',
        label: 'Your Google Sheet',
        owner: 'existing',
        items: [
          { id: 'tabs', label: 'One tab per record type' },
          { id: 'rows', label: 'One row per record' },
        ],
      },
    ],
  },
  steps: [
    'You save an expense. It is written to SQLite, and the screen updates from there, online or not.',
    'The same change goes into the sync queue, which keeps one entry per record: a second edit replaces the first.',
    'Five seconds after the last change, or every 15 minutes, or when you pull to refresh, the engine pushes the queue to the sheet.',
    'Then it reads the sheet back and stores the rows, leaving alone every record that still has a change in the queue.',
  ],
  decisions: [
    {
      title: 'An edit made while the last one is being sent',
      problem: 'The queue holds one entry per record. Removing that entry after a push would also remove an edit made while the push was running.',
      decision: 'The entry is removed only if its timestamp is the one that was pushed. A newer edit changes the timestamp, so it stays queued and goes out next.',
      code: { label: 'deleteIfUnchanged', href: at(QUEUE, 72, 83) },
      test: { label: 'an edit made while the create is being pushed is pushed next', href: at(TESTS, 330) },
    },
    {
      title: 'A new row whose reply got lost',
      problem: 'If the connection drops after the sheet has saved a new row but before the phone hears so, a simple retry adds the expense twice.',
      decision: 'Every push looks the record up by its id first: update the row if it is there, append it if not. If the lookup itself fails, that is a retry, never “not found”.',
      code: { label: '_pushRow', href: at(ENGINE, 438, 464) },
      test: { label: 'a create whose reply was lost is not appended a second time', href: at(TESTS, 664) },
    },
    {
      title: 'A full rebuild that must not lose work',
      problem: 'Rebuilding the phone’s data from the sheet could wipe expenses that were recorded offline and never sent.',
      decision: 'Records with a queued change keep their local copy. New rows are inserted before old ones are removed, so a failed insert leaves the data as it was.',
      code: { label: '_applyRemote', href: at(ENGINE, 498, 547) },
      test: { label: 'keeps the local copy and the queue entry when the push fails', href: at(TESTS, 177) },
    },
    {
      title: 'A database that people can type into',
      problem: 'It is a spreadsheet, so sooner or later someone puts text in an amount, clears an id or copies a row.',
      decision: 'A row the app cannot rely on is skipped, so one bad cell cannot stop the rest of the tab. If the broken cell is a number, the phone keeps its own good copy of that record. Of two rows with one id, the first wins.',
      code: { label: 'row checks in _applyRemote', href: at(ENGINE, 519, 535) },
      test: { label: 'rows the app cannot rely on', href: at(TESTS, 600) },
    },
  ],
  limits: [
    'Conflicts are settled by last write wins. Two phones editing the same expense do not get a merge.',
    'Changes are pushed one at a time, each with a lookup first. That is safe but slow after a long time offline.',
    'To run it, you set up your own Google Cloud project; the README walks through it in about 15 minutes.',
  ],
};

export const deepDives: Partial<Record<ProjectId, DeepDive>> = { spendsheet };
