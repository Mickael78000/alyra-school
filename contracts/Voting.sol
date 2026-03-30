// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import "@openzeppelin/contracts/access/Ownable.sol";

contract Voting is Ownable {
  struct Voter { 
    bool isRegistered; 
    bool hasVoted; 
    uint votedProposalId; 
  } 
  
  mapping(address => Voter) private voters;

  struct Proposal { 
    string description; 
    uint voteCount; 
  }


  Proposal[] public proposals;

  uint public winningProposalId;

  enum WorkflowStatus { 
    RegisteringVoters, 
    ProposalsRegistrationStarted, 
    ProposalsRegistrationEnded, 
    VotingSessionStarted, 
    VotingSessionEnded, 
    VotesTallied 
  }

  WorkflowStatus public workflowStatus;

  event VoterRegistered(address voterAddress);
  event WorkflowStatusChange(WorkflowStatus previousStatus, WorkflowStatus newStatus);
  event ProposalRegistered(uint proposalId);
  event Voted (address voter, uint proposalId);

  constructor() Ownable(msg.sender) {
  workflowStatus = WorkflowStatus.RegisteringVoters;

  voters[msg.sender].isRegistered = true;

  }

    function addVoterToWhitelist(address voter) external onlyOwner {
        
        require(workflowStatus == WorkflowStatus.RegisteringVoters, "Not registering voters");
        
        require(!voters[voter].isRegistered, "Already registered");
        
        voters[voter].isRegistered = true;
        
        emit VoterRegistered(voter);
    }

    function startProposalsRegistration() external onlyOwner {
        
        require(workflowStatus == WorkflowStatus.RegisteringVoters, "Wrong status");
        
        WorkflowStatus previousStatus = workflowStatus;
        workflowStatus = WorkflowStatus.ProposalsRegistrationStarted;
        
        emit WorkflowStatusChange(previousStatus, workflowStatus);
    }

    function addProposal(string calldata desc) external {
        
        require(voters[msg.sender].isRegistered, "Not registered");
        
        require(workflowStatus == WorkflowStatus.ProposalsRegistrationStarted, "Not registering proposals");
        
        proposals.push(Proposal(desc, 0));
        
        emit ProposalRegistered(proposals.length - 1);
    }

    function endProposalRegistration() external onlyOwner {
        
        require(workflowStatus == WorkflowStatus.ProposalsRegistrationStarted, "Wrong status");
        
        WorkflowStatus previousStatus = workflowStatus;
        workflowStatus = WorkflowStatus.ProposalsRegistrationEnded;
        
        emit WorkflowStatusChange(previousStatus, workflowStatus);
    }

    function startVotingSession() external onlyOwner {
        
        require(workflowStatus == WorkflowStatus.ProposalsRegistrationEnded, "Wrong status");
        
        WorkflowStatus previousStatus = workflowStatus;
        workflowStatus = WorkflowStatus.VotingSessionStarted;
        
        emit WorkflowStatusChange(previousStatus, workflowStatus);
    }

    function vote(uint proposalId) external {
        
        require(voters[msg.sender].isRegistered, "Not registered");
        
        require(workflowStatus == WorkflowStatus.VotingSessionStarted, "Not voting session");
        
        require(!voters[msg.sender].hasVoted, "Already voted");
        
        require(proposalId < proposals.length, "Invalid proposal");
        
        voters[msg.sender].hasVoted = true;
        
        voters[msg.sender].votedProposalId = proposalId;
        
        proposals[proposalId].voteCount++;
        
        emit Voted(msg.sender, proposalId);
    }

    function endVotingSession() external onlyOwner {
        
        require(workflowStatus == WorkflowStatus.VotingSessionStarted, "Wrong status");
        
        WorkflowStatus previousStatus = workflowStatus;
        workflowStatus = WorkflowStatus.VotingSessionEnded;
        
        emit WorkflowStatusChange(previousStatus, workflowStatus);
    }

    function tallyVotes() external onlyOwner {
      require(workflowStatus == WorkflowStatus.VotingSessionEnded, "Wrong status");
      uint _winningProposalId = 0;
      for (uint p = 1; p < proposals.length; p++) {
          if (proposals[p].voteCount > proposals[_winningProposalId].voteCount) {
              _winningProposalId = p;
          }
      }
      winningProposalId = _winningProposalId;
      workflowStatus = WorkflowStatus.VotesTallied;
      emit WorkflowStatusChange(WorkflowStatus.VotingSessionEnded, workflowStatus);
    }


    function getVoter(address _voter) external view returns(Voter memory) {
      require(msg.sender == owner() || voters[_voter].isRegistered, "Not authorized");
      require(voters[_voter].isRegistered == true, "Not voter");

      return voters[_voter];
    }

    function resetWorkflow() external onlyOwner {
        require(workflowStatus == WorkflowStatus.VotesTallied, "Can only reset after tallying");
        
        // Reset workflow status
        workflowStatus = WorkflowStatus.RegisteringVoters;
        
        // Clear proposals (optional - depends on your requirements)
        delete proposals;
        
        // Reset winning proposal
        winningProposalId = 0;
        
        // Optional: Reset all voters (if you want fresh voter list)
        // Note: You'd need to track voter addresses in an array to do this
        
        emit WorkflowStatusChange(WorkflowStatus.VotesTallied, WorkflowStatus.RegisteringVoters);
    }

}
