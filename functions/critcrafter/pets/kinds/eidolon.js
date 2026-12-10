'use strict'
// Eidolons (SPEC "Eidolon"; worked numbers: pet-goldens.md section 3). The logic lives in ../eidolon.js.
const { buildEidolonFor } = require('../eidolon')
const { adapterOptions, toPartial } = require('../adapter')

const build = (subject, env) => toPartial(env, buildEidolonFor(env.build, subject.typeName, adapterOptions(env)))

module.exports = { kind: 'eidolon', build }
