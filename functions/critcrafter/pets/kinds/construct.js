'use strict'
// Construct companions (SPEC "Construct"; worked numbers: pet-goldens.md section 4). The logic lives in ../construct.js.
const { buildConstructFor } = require('../construct')
const { adapterOptions, toPartial } = require('../adapter')

const build = (subject, env) => toPartial(env, buildConstructFor(env.build, subject.route, adapterOptions(env)))

module.exports = { kind: 'construct', build }
