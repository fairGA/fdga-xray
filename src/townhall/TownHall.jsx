import React from 'react';
import BallotChoice from '../components/BallotChoice';
import CountyMaps from './CountyMaps';
import StatewideShare from './StatewideShare';
import SeatResults from './SeatResults';
import DistrictTable from './DistrictTable';
import VotesVsSeats from './VotesVsSeats';
import UniformShift from './UniformShift';
import SeatsVotesCurve from './SeatsVotesCurve';
import ProjectedVsActual from './ProjectedVsActual';
import SeatingCharts from './SeatingCharts';
import GeneralAssemblyCompetition from './GeneralAssemblyCompetition';
import { TH_YEAR } from '../lib/townhall';

/** Slide index for the Town Hall navigation, in deck order. */
const SLIDES = [
  ['th-statewide', '7, 10', 'Statewide vote share'],
  ['th-county-maps', '8–9', 'County maps'],
  ['th-seats', '11, 14', 'GA seats & definitions'],
  ['th-table-us_house', '15', 'Congress table'],
  ['th-votes-seats', '16', 'Votes vs seats'],
  ['th-uniform-shift', '17', 'Uniform shift'],
  ['th-curve-us_house', '18', 'Congress curve'],
  ['th-table-state_senate', '20', 'Senate table'],
  ['th-projected-state_senate', '21', 'Senate lean vs result'],
  ['th-curve-state_senate', '22', 'Senate curve'],
  ['th-changed-state_senate', '23', 'Senate 2023 changes'],
  ['th-seating', '24, 28–29', 'Seating charts'],
  ['th-table-state_house', '26', 'House table'],
  ['th-changed-state_house', '27', 'House 2023 changes'],
  ['th-projected-state_house', '30', 'House lean vs result'],
  ['th-curve-state_house', '31', 'House curve'],
  ['th-ga-competition', '32', 'Contested vs competitive'],
  ['ballot-choice', '33', 'Votes by race type'],
];

/**
 * Town Hall 2026 view: one section per analysis slide of the December 2026
 * Town Hall deck, in slide order, each fixed to the year, race and seat
 * comparison that slide uses.
 */
export default function TownHall({ story }) {
  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const plans = story.plans || {};
  const effects = story.map_effect || {};
  return (
    <div className="story-layout">
      <nav className="th-nav" aria-label="Town Hall slides">
        <p className="kicker">Town Hall {TH_YEAR} · slides</p>
        <ol>
          {SLIDES.map(([id, slide, label]) => (
            <li key={id}>
              <button type="button" onClick={() => jump(id)}>
                <span className="th-slide">{slide}</span> {label}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <main id="top" className="story-flow vertical" aria-label={`Town Hall ${TH_YEAR}`}>
        <StatewideShare statewide={story.statewide} />
        <CountyMaps counties={story.counties} countyVotes={story.county_votes} />
        <SeatResults contests={story.contests} />
        <DistrictTable chamber="us_house" plans={plans.us_house} contests={story.contests} effect={effects.us_house} slides={{ result: '15' }} />
        <VotesVsSeats chamberYear={story.chamber_year} statewide={story.statewide} />
        <UniformShift plans={plans} contests={story.contests} statewide={story.statewide} effects={effects} />
        <SeatsVotesCurve chamber="us_house" plans={plans.us_house} contests={story.contests} statewide={story.statewide} bench={story.swing_bench?.us_house} slide={18} />
        <DistrictTable chamber="state_senate" plans={plans.state_senate} contests={story.contests} effect={effects.state_senate} slides={{ result: '20', changed: '23' }} />
        <ProjectedVsActual chamber="state_senate" plans={plans.state_senate} contests={story.contests} effect={effects.state_senate} slide={21} />
        <SeatsVotesCurve chamber="state_senate" plans={plans.state_senate} contests={story.contests} statewide={story.statewide} bench={story.swing_bench?.state_senate} slide={22} />
        <SeatingCharts plans={plans} contests={story.contests} ensembles={story.ensemble} />
        <DistrictTable chamber="state_house" plans={plans.state_house} contests={story.contests} effect={effects.state_house} slides={{ result: '26', changed: '27' }} />
        <ProjectedVsActual chamber="state_house" plans={plans.state_house} contests={story.contests} effect={effects.state_house} slide={30} />
        <SeatsVotesCurve chamber="state_house" plans={plans.state_house} contests={story.contests} statewide={story.statewide} bench={story.swing_bench?.state_house} slide={31} />
        <GeneralAssemblyCompetition contests={story.contests} />
        <BallotChoice contests={story.contests} statewide={story.statewide} year={TH_YEAR} code="S33" />
      </main>
    </div>
  );
}
