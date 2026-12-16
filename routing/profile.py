"""Conservative OSM-tag baseline, not field access/turn-restriction certification."""
VEHICLE={'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','service'}
WALK=VEHICLE|{'footway','path','steps','pedestrian','track','cycleway'}
DENIED={'no','private','agricultural','forestry','delivery','customers','destination'}

def modes(tags):
    highway=tags.get('highway');result=[]
    # Conditional restrictions/unknown direction require a richer profile; omit them.
    if any(':conditional' in key for key in tags) or tags.get('area')=='yes':return result
    for mode,keys,classes in [('pedestrian',['foot'],WALK),('vehicle',['motorcar','motor_vehicle','vehicle'],VEHICLE)]:
        if highway not in classes:continue
        access=next((tags[k] for k in keys+['access'] if k in tags),None)
        if access in DENIED:continue
        if mode=='pedestrian' and highway in {'motorway','motorway_link','trunk','trunk_link'} and tags.get('foot') not in {'yes','designated','permissive'}:continue
        oneway=tags.get('oneway:foot','no') if mode=='pedestrian' else tags.get('oneway','yes' if tags.get('junction')=='roundabout' else 'no')
        if oneway not in {'yes','1','true','-1','reverse','no','0','false'}:continue
        direction='forward' if oneway in {'yes','1','true'} else 'reverse' if oneway in {'-1','reverse'} else 'both'
        result.append((mode,direction))
    return result
