'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Hazard = require('../models/Hazard');
const Vote = require('../models/Vote');
const Notification = require('../models/Notification');
const { applyPriorityToDoc } = require('../services/priorityService');

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const SAMPLE_HAZARDS = [
  {
    title: 'Uncovered manhole beside Gandhi Hospital main gate',
    description: 'Stormwater manhole cover is missing right outside the hospital exit lane. Extremely dangerous for ambulances, pedestrians, and night-time riders.',
    category: 'open_manhole',
    severity: 'critical',
    status: 'verified',
    latitude: 17.4374,
    longitude: 78.4995,
    address: 'Gandhi Hospital Road, Musheerabad, Hyderabad',
    daysOld: 4,
    votes: ['confirm', 'confirm', 'confirm']
  },
  {
    title: 'Deep waterlogging at Ameerpet Metro junction',
    description: 'Ankle-to-knee deep rainwater pools across both left lanes after light showers, stalling two-wheelers and slowing emergency vehicles.',
    category: 'waterlogging',
    severity: 'high',
    status: 'pending_verification',
    latitude: 17.4375,
    longitude: 78.4483,
    address: 'Ameerpet X Roads, Hyderabad',
    daysOld: 6,
    votes: ['confirm', 'confirm']
  },
  {
    title: 'Crater-sized pothole near Krishnaveni School zone',
    description: 'Wide asphalt collapse covering nearly half a lane directly on the school bus approach road. Two bikes skidded here this week.',
    category: 'pothole',
    severity: 'critical',
    status: 'in_progress',
    latitude: 17.4377,
    longitude: 78.4481,
    address: 'SR Nagar Link Road, Ameerpet, Hyderabad',
    daysOld: 9,
    votes: ['confirm', 'confirm', 'confirm']
  },
  {
    title: 'Damaged road divider blocks right turn at Hitech City',
    description: 'Broken concrete median slab jutting into the fast lane near Cyber Towers junction. Needs debris clearance and reflective cones.',
    category: 'road_obstruction',
    severity: 'high',
    status: 'verified',
    latitude: 17.4491,
    longitude: 78.3804,
    address: 'Hitech City Main Road, Madhapur, Hyderabad',
    daysOld: 3,
    votes: ['confirm', 'confirm']
  },
  {
    title: 'Uprooted tree branch narrowing Banjara Hills Road 12',
    description: 'Heavy banyan branch snapped during strong winds and blocks the curb lane plus footpath access. Pedestrians must step into traffic.',
    category: 'fallen_tree',
    severity: 'high',
    status: 'reported',
    latitude: 17.4126,
    longitude: 78.4378,
    address: 'Road No. 12, Banjara Hills, Hyderabad',
    daysOld: 2,
    votes: []
  },
  {
    title: 'Pipeline trench left unrestored in Kukatpally',
    description: 'Utility trench dug across the carriageway was refilled loosely with gravel and has sunk significantly after traffic compression.',
    category: 'road_damage',
    severity: 'medium',
    status: 'pending_verification',
    latitude: 17.4849,
    longitude: 78.4089,
    address: 'KPHB Phase 3 Main Road, Kukatpally, Hyderabad',
    daysOld: 11,
    votes: ['confirm']
  },
  {
    title: 'Minor fender-bender blocking Secunderabad Clock Tower lane',
    description: 'Two vehicles involved in a low-speed collision remain parked near the roundabout exit waiting for clearance, causing congestion.',
    category: 'accident',
    severity: 'medium',
    status: 'disputed',
    latitude: 17.4399,
    longitude: 78.4983,
    address: 'Clock Tower Circle, Secunderabad',
    daysOld: 1,
    votes: ['dispute', 'dispute', 'dispute']
  },
  {
    title: 'Uneven patched pothole near Care Hospital entrance',
    description: 'Temporary brick filling washed out leaving exposed edges right where autos drop off patients.',
    category: 'pothole',
    severity: 'high',
    status: 'pending_verification',
    latitude: 17.4125,
    longitude: 78.4441,
    address: 'Road No. 1, Banjara Hills, Hyderabad',
    daysOld: 5,
    votes: ['confirm', 'confirm']
  },
  {
    title: 'Standing sewage overflow outside Dilsukhnagar stop',
    description: 'Blocked drain pushes slippery wastewater onto the bus bay lane, creating foul odor and traction risk for commuters.',
    category: 'waterlogging',
    severity: 'medium',
    status: 'reported',
    latitude: 17.3686,
    longitude: 78.5264,
    address: 'Dilsukhnagar Bus Stand Road, Hyderabad',
    daysOld: 7,
    votes: []
  },
  {
    title: 'Broken street sign leaning over footpath in Begumpet',
    description: 'Directional board bolt sheared off and the metal corner hangs near shoulder height on the pedestrian walkway.',
    category: 'other',
    severity: 'low',
    status: 'reported',
    latitude: 17.4442,
    longitude: 78.4682,
    address: 'Begumpet Airport Road, Hyderabad',
    daysOld: 4,
    votes: []
  },
  {
    title: 'Open storm grate repaired near LB Nagar Circle',
    description: 'Heavy iron grate was cracked and missing bars; municipal crew replaced it with a reinforced cover and reflective paint.',
    category: 'open_manhole',
    severity: 'high',
    status: 'resolved',
    latitude: 17.3472,
    longitude: 78.5478,
    address: 'LB Nagar Junction, Hyderabad',
    daysOld: 14,
    resolvedDaysAgo: 2,
    votes: ['confirm', 'confirm', 'confirm']
  },
  {
    title: 'Fallen signage cleared on Gachibowli Flyover ramp',
    description: 'Overhead flex banner frame fell across the service road shoulder and was removed within 24 hours by maintenance staff.',
    category: 'road_obstruction',
    severity: 'medium',
    status: 'resolved',
    latitude: 17.44,
    longitude: 78.3489,
    address: 'Gachibowli Flyover Service Road, Hyderabad',
    daysOld: 10,
    resolvedDaysAgo: 6,
    votes: ['confirm', 'confirm']
  },
  {
    title: 'Duplicate gravel pile report near Madhapur',
    description: 'Small construction sand heap previously reported under an adjacent pin; cleared by local contractor.',
    category: 'other',
    severity: 'low',
    status: 'rejected',
    latitude: 17.448,
    longitude: 78.3908,
    address: 'Madhapur IT Hub Road, Hyderabad',
    daysOld: 8,
    rejectReason: 'Duplicate of an existing road obstruction report in the same block.',
    votes: ['dispute']
  },
  {
    title: 'Cracked concrete pavement near Charminar pedestrian lane',
    description: 'Multiple shattered slabs make wheelchair and stroller passage difficult along the outer market street.',
    category: 'road_damage',
    severity: 'medium',
    status: 'verified',
    latitude: 17.3616,
    longitude: 78.4747,
    address: 'Laad Bazaar Approach, Charminar, Hyderabad',
    daysOld: 12,
    votes: ['confirm', 'confirm', 'confirm']
  }
];

async function upsertUser({ name, email, password, role, phone, civicPoints }) {
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({ name, email, password, role, phone, civicPoints });
  }
  return user;
}

async function seed() {
  const shouldReset = process.argv.includes('--reset');
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB for seeding.');

  if (shouldReset) {
    await Promise.all([
      Vote.deleteMany({}),
      Notification.deleteMany({}),
      Hazard.deleteMany({}),
      User.deleteMany({})
    ]);
    console.log('Cleared existing collections (--reset).');
  }

  const admin = await upsertUser({
    name: process.env.SEED_ADMIN_NAME || 'Municipal Admin',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@hazardalert.local',
    password: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@Admin123',
    role: 'admin',
    phone: '+91 40 2322 0000',
    civicPoints: 120
  });

  const citizen1 = await upsertUser({
    name: process.env.SEED_CITIZEN_NAME || 'Demo Citizen',
    email: process.env.SEED_CITIZEN_EMAIL || 'citizen@hazardalert.local',
    password: process.env.SEED_CITIZEN_PASSWORD || 'ChangeMe@Citizen123',
    role: 'citizen',
    phone: '+91 98765 43210',
    civicPoints: 65
  });

  const citizen2 = await upsertUser({
    name: 'Kiran Verma',
    email: 'kiran@hazardalert.local',
    password: process.env.SEED_CITIZEN_PASSWORD || 'ChangeMe@Citizen123',
    role: 'citizen',
    civicPoints: 40
  });

  const citizen3 = await upsertUser({
    name: 'Meena Reddy',
    email: 'meena@hazardalert.local',
    password: process.env.SEED_CITIZEN_PASSWORD || 'ChangeMe@Citizen123',
    role: 'citizen',
    civicPoints: 35
  });

  const voterPool = [citizen2, citizen3, admin];
  let createdCount = 0;

  for (const item of SAMPLE_HAZARDS) {
    const existing = await Hazard.findOne({ title: item.title });
    if (existing) continue;

    const createdAt = daysAgo(item.daysOld);
    const resolvedAt = item.resolvedDaysAgo ? daysAgo(item.resolvedDaysAgo) : null;

    const history = [
      {
        fromStatus: null,
        toStatus: 'reported',
        changedBy: citizen1._id,
        changedByName: citizen1.name,
        reason: 'Sample seed report submitted for demonstration',
        timestamp: createdAt
      }
    ];

    if (item.status !== 'reported') {
      history.push({
        fromStatus: 'reported',
        toStatus: item.status,
        changedBy: admin._id,
        changedByName: admin.name,
        reason: item.rejectReason || `Seeded lifecycle state: ${item.status.replace(/_/g, ' ')}`,
        timestamp: resolvedAt || daysAgo(Math.max(0, item.daysOld - 1))
      });
    }

    const hazard = new Hazard({
      title: item.title,
      description: item.description,
      category: item.category,
      severity: item.severity,
      status: item.status,
      location: {
        type: 'Point',
        coordinates: [item.longitude, item.latitude]
      },
      address: item.address,
      reportedBy: citizen1._id,
      confirmCount: item.votes.filter((v) => v === 'confirm').length,
      disputeCount: item.votes.filter((v) => v === 'dispute').length,
      statusHistory: history,
      resolvedAt
    });

    hazard.createdAt = createdAt;
    applyPriorityToDoc(hazard);
    await hazard.save({ timestamps: false });

    for (let i = 0; i < item.votes.length && i < voterPool.length; i++) {
      await Vote.updateOne(
        { hazard: hazard._id, user: voterPool[i]._id },
        {
          $setOnInsert: {
            voteType: item.votes[i],
            note:
              item.votes[i] === 'confirm'
                ? 'Confirmed on site during daily commute.'
                : 'Appears resolved or mislocated.'
          }
        },
        { upsert: true }
      );
    }

    createdCount++;
  }

  console.log(`Seed complete. Created ${createdCount} new sample hazards.`);
  console.log('Demo accounts (override via backend/.env):');
  console.log(`  Admin   : ${admin.email}`);
  console.log(`  Citizen : ${citizen1.email}`);

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
