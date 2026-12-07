import type { Request, Response } from 'express'
import { createContributionSchema, createGoalSchema, updateGoalSchema } from '@finnote/shared'
import { currentUser } from '../middleware/auth.js'
import * as service from '../services/goals.service.js'
import { idParam } from '../utils/params.js'
import { parse, parsePatch } from '../utils/validate.js'

export async function list(req: Request, res: Response) {
  res.json(await service.listGoals(currentUser(req).id))
}

export async function get(req: Request, res: Response) {
  res.json(await service.getGoal(currentUser(req).id, idParam(req)))
}

export async function create(req: Request, res: Response) {
  const input = parse(createGoalSchema, req.body)
  res.status(201).json(await service.createGoal(currentUser(req).id, input))
}

export async function update(req: Request, res: Response) {
  const input = parsePatch(updateGoalSchema, req.body)
  res.json(await service.updateGoal(currentUser(req).id, idParam(req), input))
}

export async function remove(req: Request, res: Response) {
  await service.deleteGoal(currentUser(req).id, idParam(req))
  res.status(204).end()
}

export async function addContribution(req: Request, res: Response) {
  const input = parse(createContributionSchema, req.body)
  res.status(201).json(await service.addContribution(currentUser(req).id, idParam(req), input))
}

export async function removeContribution(req: Request, res: Response) {
  const goal = await service.deleteContribution(
    currentUser(req).id,
    idParam(req),
    idParam(req, 'contributionId'),
  )
  res.json(goal)
}
