import random

def tournament(population, scores, size=3):
    '''
    Picks `size` chromosomes at random and returns a copy of the fittest one
    '''
    positions = random.sample(range(len(population)), size)
    highest = max(positions,key=lambda i:scores[i] )
    return list(population[highest])

def selection(population, scores):
    '''
    Returns the parents for the next generation, one per chromosome
    in the population. Fitter chromosomes are likely to appear more than once
    '''
    return [tournament(population, scores) for _ in range(len(population))]
